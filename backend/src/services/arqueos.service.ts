import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  estadoDiferencia,
  PARAMETRO_TOLERANCIA_ARQUEO,
  TOLERANCIA_ARQUEO_POR_DEFECTO,
  type ArquearTurno,
  type CerrarTurno,
  type CierreReporte,
  type ReporteCaja,
  type ResultadoArqueo,
  type ResultadoCierre,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import { CajaModel, nombreDe, type OperacionesCaja, type TurnoCajaFila } from '../models/caja.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import {
  aEfectivo,
  agruparVentas,
  aMovimiento,
  avisarCaja,
  calcularEfectivo,
  conClave,
  contarCobros,
  efectivoDelTurno,
  errorSinTurno,
  pagosPendientes,
  puede,
  sumarMontos,
  textoBs,
  valorizarConteo,
} from './caja.service.js';

/**
 * CAPA SERVICE: arqueo ciego, cierre de turno y reportes X (parcial) y Z (cierre).
 * Esperado, contado y diferencia se calculan aquí, nunca en el navegador.
 */
@Injectable()
export class ArqueosService {
  constructor(
    private readonly caja: CajaModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  /** Corte parcial: no cierra ni cambia nada. */
  reporteX(ctx: ContextoSolicitud, ahora: Date = new Date()): Promise<ReporteCaja> {
    return this.caja.transaccion(ctx.sucursalId, async (op) => {
      const turno = await op.turnoVigente();
      if (!turno) throw errorSinTurno();
      return construirReporte(op, ctx, turno, 'X', ahora);
    });
  }

  /** Guarda el conteo y recién entonces calcula la diferencia. Volver a contar crea otra versión. */
  async arquear(
    ctx: ContextoSolicitud,
    turnoId: string,
    d: ArquearTurno,
    ahora: Date = new Date(),
  ): Promise<ResultadoArqueo> {
    const r = await this.caja.transaccion(ctx.sucursalId, async (op) => {
      const turno = exigirTurnoCerrable(ctx, await op.bloquearTurno(turnoId));
      const conteo = await valorizarConteo(op, d.conteo);
      const pagos = await op.pagosDelTurno(turno.id);
      const { esperado } = calcularEfectivo(
        turno.fondo_inicial,
        pagos,
        await op.movimientosDelTurno(turno.id, turno.caja_id),
      );
      const diferencia = conteo.total.minus(esperado);
      const tolerancia = await toleranciaArqueo(op);
      const dentro = diferencia.abs().lte(tolerancia);
      const version = ((await op.ultimoArqueo(turno.id))?.version ?? 0) + 1;

      const otrosMetodos = Object.fromEntries(
        agruparVentas(pagos)
          .filter((v) => !v.esEfectivo)
          .map((v) => [v.codigo, { confirmado: v.confirmado.total, pendiente: v.pendiente.total }]),
      );
      const arqueo = await op.crearArqueo({
        turno_id: turno.id,
        version,
        tipo: 'CIERRE_TURNO',
        ciego: !puede(ctx, 'caja.ver_esperado'),
        efectivo_esperado: esperado,
        efectivo_contado: conteo.total,
        diferencia,
        otros_metodos: otrosMetodos,
        dentro_tolerancia: dentro,
        estado: dentro ? 'CONFIRMADO' : 'PENDIENTE_APROBACION',
        contado_por_id: ctx.usuarioId,
        creado_en: ahora,
      });
      await op.crearConteo(
        {
          turno_id: turno.id,
          arqueo_id: arqueo.id,
          tipo: 'CIERRE',
          total: conteo.total,
          contado_por_id: ctx.usuarioId,
          fecha: ahora,
        },
        conteo.detalles,
      );
      return { arqueoId: arqueo.id, version, contado: conteo.total, esperado, diferencia, tolerancia, dentro };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'caja', accion: 'arqueo', entidad: 'arqueo', entidad_id: r.arqueoId,
      descripcion: `Conteo ${r.version}: ${textoBs(r.contado)} · diferencia ${textoBs(r.diferencia)}`,
      datos_despues: {
        turnoId,
        version: r.version,
        contado: r.contado.toFixed(2),
        esperado: r.esperado.toFixed(2),
        diferencia: r.diferencia.toFixed(2),
        dentroTolerancia: r.dentro,
      },
    });
    avisarCaja(this.tiempoReal, ctx);

    return {
      arqueoId: r.arqueoId,
      version: r.version,
      contado: Number(r.contado),
      diferencia: Number(r.diferencia),
      estado: estadoDiferencia(Number(r.diferencia)),
      dentroTolerancia: r.dentro,
      tolerancia: Number(r.tolerancia),
      puedeCerrar: r.dentro || puede(ctx, 'caja.aprobar_diferencia'),
      ...(puede(ctx, 'caja.ver_esperado') ? { esperado: Number(r.esperado) } : {}),
    };
  }

  /**
   * Cierra el turno con el último arqueo. Exige que no queden cuentas abiertas, que el efectivo
   * no se haya movido desde el conteo y, fuera de tolerancia, `caja.aprobar_diferencia`.
   */
  async cerrar(
    ctx: ContextoSolicitud,
    turnoId: string,
    d: Omit<CerrarTurno, 'claveIdempotencia'>,
    clave: string | null = null,
    ahora: Date = new Date(),
  ): Promise<ResultadoCierre> {
    const { resultado, repetida } = await conClave(
      this.caja,
      ctx,
      {
        clave,
        ruta: `caja/turnos/${turnoId}/cerrar`,
        codigoEstado: HttpStatus.OK,
        contenido: [d.arqueoId ?? null, d.fondoSiguiente, d.comentario ?? null],
      },
      ahora,
      (op) => this.registrarCierre(op, ctx, turnoId, d, ahora),
    );
    if (repetida) return resultado;

    const cierre = resultado.reporte.cierre!;
    await this.bitacora.registrar(ctx, {
      modulo: 'caja', accion: 'cerrar_turno', entidad: 'turno_caja', entidad_id: turnoId,
      descripcion: `Turno N.º ${resultado.reporte.turno.numero} · diferencia ${textoBs(cierre.diferencia)}`,
      datos_despues: {
        estado: resultado.estado,
        esperado: resultado.reporte.efectivo.esperado,
        contado: cierre.contado,
        diferencia: cierre.diferencia,
        fondoSiguiente: cierre.fondoSiguiente,
        aprobadoPor: cierre.aprobadoPor,
        comentario: cierre.comentario,
        huella: cierre.huella,
      },
    });
    avisarCaja(this.tiempoReal, ctx);
    return resultado;
  }

  private async registrarCierre(
    op: OperacionesCaja,
    ctx: ContextoSolicitud,
    turnoId: string,
    d: Omit<CerrarTurno, 'claveIdempotencia'>,
    ahora: Date,
  ): Promise<ResultadoCierre> {
    const turno = exigirTurnoCerrable(ctx, await op.bloquearTurno(turnoId));

    const abiertas = await op.cuentasAbiertasDelTurno(turno.id);
    if (abiertas.length > 0) {
      const lista = abiertas.map((c) => (c.mesa ? `N.º ${c.numero} · ${c.mesa.nombre}` : `N.º ${c.numero}`));
      throw new ErrorNegocio(
        'CUENTAS_ABIERTAS',
        `No se puede cerrar la caja con cuentas abiertas: ${lista.join(', ')}.`,
        HttpStatus.CONFLICT,
        { cuentas: lista },
      );
    }

    const arqueo = await op.ultimoArqueo(turno.id);
    if (!arqueo) {
      throw new ErrorNegocio('SIN_ARQUEO', 'Cuenta el efectivo antes de cerrar la caja.', HttpStatus.CONFLICT);
    }
    const { esperado } = await efectivoDelTurno(op, turno);
    if ((d.arqueoId && d.arqueoId !== arqueo.id) || !esperado.equals(arqueo.efectivo_esperado)) {
      throw new ErrorNegocio(
        'ARQUEO_DESACTUALIZADO',
        'La caja se movió o se volvió a contar después de tu conteo. Cuenta de nuevo.',
        HttpStatus.CONFLICT,
      );
    }
    const dentro = arqueo.dentro_tolerancia;
    if (!dentro && !puede(ctx, 'caja.aprobar_diferencia')) {
      throw new ErrorNegocio(
        'DIFERENCIA_SIN_APROBACION',
        'La diferencia supera la tolerancia. Un encargado tiene que aprobar el cierre.',
        HttpStatus.FORBIDDEN,
      );
    }
    const fondo = new Prisma.Decimal(d.fondoSiguiente.toFixed(2));
    if (fondo.gt(arqueo.efectivo_contado)) {
      throw new ErrorNegocio(
        'FONDO_INVALIDO',
        `El fondo que queda no puede ser mayor que lo contado (${textoBs(arqueo.efectivo_contado)}).`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const estado = dentro ? ('CERRADO' as const) : ('CERRADO_CON_DIFERENCIA' as const);
    await op.actualizarTurno(turno.id, {
      estado,
      cerrado_en: ahora,
      cerrado_por_id: ctx.usuarioId,
      fondo_siguiente: fondo,
    });
    const cerrado = await op.leerTurno(turno.id);
    if (!cerrado) throw new NoEncontrado('El turno');

    const reporte = await construirReporte(op, ctx, cerrado, 'Z', ahora);
    const contado = arqueo.efectivo_contado;
    const detalle: Omit<CierreReporte, 'huella'> = {
      contado: Number(contado),
      diferencia: Number(arqueo.diferencia),
      estado: estadoDiferencia(Number(arqueo.diferencia)),
      dentroTolerancia: dentro,
      tolerancia: Number(await toleranciaArqueo(op)),
      fondoSiguiente: Number(fondo),
      aRetirar: Number(contado.minus(fondo)),
      conteo: (await op.conteoDeArqueo(arqueo.id)).map((l) => ({
        etiqueta: l.denominacion.etiqueta,
        valor: Number(l.denominacion.valor),
        cantidad: l.cantidad,
        subtotal: Number(l.subtotal),
      })),
      conteosRealizados: arqueo.version,
      cerradoPor: reporte.emitidoPor,
      aprobadoPor: dentro ? null : reporte.emitidoPor,
      comentario: d.comentario || null,
    };
    const huella = createHash('sha256').update(JSON.stringify({ ...reporte, cierre: detalle })).digest('hex');

    await op.actualizarArqueo(arqueo.id, {
      comentario: detalle.comentario,
      hash_reporte: huella,
      ...(dentro
        ? {}
        : { estado: 'APROBADO', aprobado_por_id: ctx.usuarioId, aprobado_en: ahora, decision: 'ACEPTADA' }),
    });

    return { estado, reporte: { ...reporte, cierre: { ...detalle, huella } } };
  }
}

/** Turno vigente que este usuario puede arquear y cerrar: el suyo, o cualquiera si aprueba diferencias. */
function exigirTurnoCerrable(ctx: ContextoSolicitud, turno: TurnoCajaFila | null): TurnoCajaFila {
  if (!turno) throw new NoEncontrado('El turno');
  if (turno.cajero_id !== ctx.usuarioId && !puede(ctx, 'caja.aprobar_diferencia')) {
    throw new ErrorNegocio(
      'TURNO_AJENO',
      `Este turno es de ${nombreDe(turno.cajero)}. Lo cierra esa persona o un encargado.`,
      HttpStatus.FORBIDDEN,
    );
  }
  if (turno.estado !== 'ABIERTO' && turno.estado !== 'EN_ARQUEO') {
    throw new ErrorNegocio('TURNO_CERRADO', 'Este turno ya está cerrado.', HttpStatus.CONFLICT);
  }
  return turno;
}

/** `parametro_sucursal.tolerancia_arqueo` en Bs, o el valor por defecto. */
async function toleranciaArqueo(op: OperacionesCaja): Promise<Prisma.Decimal> {
  const valor = await op.parametro(PARAMETRO_TOLERANCIA_ARQUEO);
  const numero = typeof valor === 'number' || (typeof valor === 'string' && valor.trim()) ? Number(valor) : NaN;
  return new Prisma.Decimal(Number.isFinite(numero) && numero >= 0 ? numero : TOLERANCIA_ARQUEO_POR_DEFECTO);
}

async function construirReporte(
  op: OperacionesCaja,
  ctx: ContextoSolicitud,
  turno: TurnoCajaFila,
  tipo: 'X' | 'Z',
  ahora: Date,
): Promise<ReporteCaja> {
  const pagos = await op.pagosDelTurno(turno.id);
  const movimientos = await op.movimientosDelTurno(turno.id, turno.caja_id);
  const mermasCosto = await op.costoMermasDelTurno(turno.id);
  return {
    tipo,
    negocio: turno.sucursal.configuracion_ticket?.nombre_negocio ?? turno.sucursal.nombre,
    sucursal: turno.sucursal.nombre,
    caja: turno.caja.nombre,
    turno: {
      numero: turno.numero,
      cajero: nombreDe(turno.cajero),
      fechaOperativa: turno.jornada.fecha_operativa.toISOString().slice(0, 10),
      abiertoEn: turno.abierto_en.toISOString(),
      cerradoEn: turno.cerrado_en?.toISOString() ?? null,
    },
    emitidoEn: ahora.toISOString(),
    emitidoPor: await op.nombreUsuario(ctx.usuarioId),
    cantidadCobros: contarCobros(pagos),
    ventas: agruparVentas(pagos),
    totalConfirmado: Number(sumarMontos(pagos.filter((p) => p.estado === 'CONFIRMADO'))),
    totalPendiente: Number(sumarMontos(pagos.filter((p) => p.estado === 'PENDIENTE'))),
    pendientes: pagosPendientes(pagos),
    movimientos: movimientos.map(aMovimiento),
    efectivo: aEfectivo(calcularEfectivo(turno.fondo_inicial, pagos, movimientos)),
    cuentasAbiertas: (await op.cuentasAbiertasDelTurno(turno.id)).length,
    mermasCosto: Number(mermasCosto.toDecimalPlaces(2)),
    cierre: null,
  };
}
