import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_CAJA,
  EVENTOS_SALON,
  estadoDiferencia,
  fechaOperativa,
  PARAMETRO_TOLERANCIA_ARQUEO,
  TOLERANCIA_ARQUEO_POR_DEFECTO,
  limiteMovimientoCaja,
  tienePermiso,
  TIPOS_MOVIMIENTO_POR_CLASE,
  type AbrirTurno,
  type CajaDisponible,
  type ClaseMovimientoCaja,
  type CodigoPermiso,
  type CrearMovimientoCaja,
  type DenominacionCaja,
  type EfectivoCaja,
  type EstadoDiferencia,
  type LineaConteo,
  type MotivoCaja,
  type MovimientoCajaDetalle,
  type PagoPendienteTurno,
  type ReporteCaja,
  type ResumenTurnoCaja,
  type TurnoActualRespuesta,
  type VentaMetodo,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  CajaModel,
  nombreDe,
  type CajaFila,
  type DetalleConteo,
  type MovimientoFila,
  type OperacionesCaja,
  type PagoTurnoFila,
  type SucursalCajaFila,
  type TurnoCajaFila,
  type TurnoCerradoFila,
} from '../models/caja.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import { esDuplicado } from './cuentas.service.js';

export interface EfectivoCalculado {
  fondoInicial: Prisma.Decimal;
  cobros: Prisma.Decimal;
  ingresos: Prisma.Decimal;
  egresos: Prisma.Decimal;
  sangrias: Prisma.Decimal;
  esperado: Prisma.Decimal;
}

/** Un turno cerrado en el historial de cajas. Los montos viajan solo con `caja.ver_esperado`. */
export interface TurnoCerradoCaja {
  turnoId: string;
  numero: number;
  caja: string;
  cajero: string;
  cerradoPor: string | null;
  fechaOperativa: string;
  abiertoEn: string;
  cerradoEn: string | null;
  estado: 'CERRADO' | 'CERRADO_CON_DIFERENCIA';
  fondoInicial: number;
  /** `null` si el turno se cerró sin conteo (no debería pasar) */
  esperado: number | null;
  contado: number | null;
  diferencia: number | null;
  estadoDiferencia: EstadoDiferencia | null;
  dentroTolerancia: boolean | null;
}

export interface PaginaHistorialCaja {
  turnos: TurnoCerradoCaja[];
  /** Id para pedir la página siguiente; `null` si no hay más */
  siguiente: string | null;
}

/** Turnos por página en el historial de cajas */
export const TURNOS_POR_PAGINA = 20;

/**
 * CAPA SERVICE: turno de caja (estado, apertura y movimientos de efectivo).
 * El arqueo, el cierre y los reportes están en `arqueos.service.ts`.
 */
@Injectable()
export class CajaService {
  constructor(
    private readonly caja: CajaModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  turnoActual(ctx: ContextoSolicitud): Promise<TurnoActualRespuesta> {
    return this.caja.transaccion(ctx.sucursalId, async (op) => {
      const turno = await op.turnoVigente();
      const cajas = await op.cajasOperativas();
      return {
        turno: turno ? await resumirTurno(op, ctx, turno) : null,
        cajas: cajas.map(aCajaDisponible),
      };
    });
  }

  denominaciones(ctx: ContextoSolicitud): Promise<DenominacionCaja[]> {
    return this.caja.transaccion(ctx.sucursalId, async (op) =>
      (await op.denominaciones()).map((d) => ({ id: d.id, valor: Number(d.valor), tipo: d.tipo, etiqueta: d.etiqueta })),
    );
  }

  /** Motivos que se pueden elegir a mano, agrupados por sangría, ingreso o egreso. */
  motivos(ctx: ContextoSolicitud): Promise<MotivoCaja[]> {
    return this.caja.transaccion(ctx.sucursalId, async (op) =>
      (await op.motivos(ctx.organizacionId)).flatMap((m): MotivoCaja[] => {
        const clase = (Object.keys(TIPOS_MOVIMIENTO_POR_CLASE) as ClaseMovimientoCaja[]).find((c) =>
          TIPOS_MOVIMIENTO_POR_CLASE[c].includes(m.tipo),
        );
        if (!clase) return [];
        const tope = m.monto_requiere_autorizacion;
        return [{ id: m.id, nombre: m.nombre, clase, montoRequiereAutorizacion: tope == null ? null : Number(tope) }];
      }),
    );
  }

  /** Historial de turnos cerrados de la sucursal, del más reciente al más antiguo. Solo lectura. */
  async historial(ctx: ContextoSolicitud, despuesDe?: string): Promise<PaginaHistorialCaja> {
    // Uno de más para saber si hay otra página
    const filas = await this.caja.turnosCerrados(ctx.sucursalId, TURNOS_POR_PAGINA + 1, despuesDe);
    const pagina = filas.slice(0, TURNOS_POR_PAGINA);
    return {
      turnos: pagina.map(aTurnoCerrado),
      siguiente: filas.length > TURNOS_POR_PAGINA ? (pagina.at(-1)?.id ?? null) : null,
    };
  }

  /**
   * Vuelve a armar el reporte Z de un turno cerrado (para verlo o reimprimirlo desde el historial).
   * Lee lo guardado: no cambia nada.
   */
  reporteDeTurno(ctx: ContextoSolicitud, turnoId: string, ahora: Date = new Date()): Promise<ReporteCaja> {
    return this.caja.transaccion(ctx.sucursalId, async (op) => {
      const turno = await op.leerTurno(turnoId);
      if (!turno) throw new NoEncontrado('El turno');
      if (turno.estado === 'ABIERTO' || turno.estado === 'EN_ARQUEO') {
        throw new ErrorNegocio(
          'TURNO_ABIERTO',
          'Este turno sigue abierto: usa «Ver resumen del turno».',
          HttpStatus.CONFLICT,
        );
      }
      const pagos = await op.pagosDelTurno(turno.id);
      const movimientos = await op.movimientosDelTurno(turno.id, turno.caja_id);
      const arqueo = await op.arqueoDeCierre(turno.id);
      const fondoSiguiente = turno.fondo_siguiente ?? new Prisma.Decimal(0);
      const cerradoPor = turno.cerrado_por_id ? await op.nombreUsuario(turno.cerrado_por_id) : '';
      return {
        tipo: 'Z',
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
        mermasCosto: Number((await op.costoMermasDelTurno(turno.id)).toDecimalPlaces(2)),
        cierre: arqueo
          ? {
              contado: Number(arqueo.efectivo_contado),
              diferencia: Number(arqueo.diferencia),
              estado: estadoDiferencia(Number(arqueo.diferencia)),
              dentroTolerancia: arqueo.dentro_tolerancia,
              tolerancia: Number(await toleranciaActual(op)),
              fondoSiguiente: Number(fondoSiguiente),
              aRetirar: Number(arqueo.efectivo_contado.minus(fondoSiguiente)),
              conteo: (await op.conteoDeArqueo(arqueo.id)).map((l) => ({
                etiqueta: l.denominacion.etiqueta,
                valor: Number(l.denominacion.valor),
                cantidad: l.cantidad,
                subtotal: Number(l.subtotal),
              })),
              conteosRealizados: arqueo.version,
              cerradoPor,
              aprobadoPor: arqueo.aprobado_por ? nombreDe(arqueo.aprobado_por) : null,
              comentario: arqueo.comentario,
              huella: arqueo.hash_reporte ?? '',
            }
          : null,
      };
    });
  }

  /** Abre el turno con el fondo contado. Crea la jornada del día si todavía no existe. */
  async abrirTurno(ctx: ContextoSolicitud, d: AbrirTurno, ahora: Date = new Date()): Promise<ResumenTurnoCaja> {
    let abierto: { resumen: ResumenTurnoCaja; jornada: ResultadoJornada };
    try {
      abierto = await this.caja.transaccion(ctx.sucursalId, async (op) => {
        const sucursal = await op.bloquearSucursal();
        if (!sucursal) throw new NoEncontrado('La sucursal');
        const vigente = await op.turnoVigente();
        if (vigente) {
          throw errorTurnoAbierto(
            `Ya hay un turno abierto en esta sucursal: N.º ${vigente.numero} de ${nombreDe(vigente.cajero)}.`,
          );
        }
        const caja = elegirCaja(await op.cajasOperativas(), d.cajaId);
        const conteo = await valorizarConteo(op, d.conteo);
        const jornada = await asegurarJornada(op, sucursal, ahora);

        const turno = await op.crearTurno({
          caja_id: caja.id,
          jornada_id: jornada.id,
          numero: await op.siguienteNumeroTurno(),
          cajero_id: ctx.usuarioId,
          abierto_por_id: ctx.usuarioId,
          abierto_en: ahora,
          fondo_inicial: conteo.total,
          fondo_origen: caja.fondo_anterior == null ? 'OTRO' : 'HEREDADO',
          observacion: d.observacion || null,
        });
        await op.crearConteo(
          { turno_id: turno.id, tipo: 'APERTURA', total: conteo.total, contado_por_id: ctx.usuarioId, fecha: ahora },
          conteo.detalles,
        );
        const fila = await op.leerTurno(turno.id);
        if (!fila) throw new NoEncontrado('El turno');
        return { resumen: await resumirTurno(op, ctx, fila), jornada };
      });
    } catch (error) {
      // Índices únicos: un turno abierto por caja y por cajero (también entre sucursales)
      if (esDuplicado(error)) {
        throw errorTurnoAbierto('Ya hay un turno abierto en esta caja o con tu usuario (revisa tus otras sucursales).');
      }
      throw error;
    }

    const { resumen, jornada } = abierto;
    if (jornada.cerradaAnterior) {
      await this.bitacora.registrar(ctx, {
        modulo: 'caja', accion: 'cerrar_jornada', entidad: 'jornada', entidad_id: jornada.cerradaAnterior.id,
        descripcion: `Jornada ${jornada.cerradaAnterior.fecha} cerrada al abrir la siguiente`,
      });
    }
    if (jornada.nueva) {
      await this.bitacora.registrar(ctx, {
        modulo: 'caja', accion: 'abrir_jornada', entidad: 'jornada', entidad_id: jornada.id,
        descripcion: `Jornada ${jornada.fecha}`,
      });
    }
    await this.bitacora.registrar(ctx, {
      modulo: 'caja', accion: 'abrir_turno', entidad: 'turno_caja', entidad_id: resumen.id,
      descripcion: `Turno N.º ${resumen.numero} · fondo ${textoBs(resumen.fondoInicial)}`,
      datos_despues: {
        numero: resumen.numero,
        cajaId: resumen.caja.id,
        fondoInicial: resumen.fondoInicial,
        fechaOperativa: resumen.fechaOperativa,
        conteo: d.conteo.filter((l) => l.cantidad > 0),
      },
    });
    avisarCaja(this.tiempoReal, ctx);
    return resumen;
  }

  /** Sangría a caja fuerte, ingreso o egreso. No se puede sacar más efectivo del que debería haber. */
  async registrarMovimiento(
    ctx: ContextoSolicitud,
    d: CrearMovimientoCaja,
    clave: string | null = null,
    ahora: Date = new Date(),
  ): Promise<MovimientoCajaDetalle> {
    let hecho: { resultado: MovimientoCajaDetalle; repetida: boolean };
    try {
      hecho = await conClave(
        this.caja,
        ctx,
        {
          clave,
          ruta: 'caja/movimientos',
          codigoEstado: HttpStatus.CREATED,
          contenido: [d.clase, d.motivoId ?? null, d.monto, d.concepto],
        },
        ahora,
        (op) => this.crearMovimiento(op, ctx, d, ahora),
      );
    } catch (error) {
      // Se deja rastro: probar montos hasta acertar el esperado queda a la vista
      if (error instanceof ErrorNegocio && error.codigo === 'EFECTIVO_INSUFICIENTE') {
        await this.bitacora.registrar(ctx, {
          modulo: 'caja', accion: 'salida_rechazada', entidad: 'movimiento_caja',
          descripcion: `${d.clase} de ${textoBs(d.monto)} sin efectivo suficiente`,
          datos_despues: { clase: d.clase, monto: d.monto, concepto: d.concepto },
        });
      }
      throw error;
    }

    const { resultado, repetida } = hecho;
    if (repetida) return resultado;
    await this.bitacora.registrar(ctx, {
      modulo: 'caja', accion: d.clase.toLowerCase(), entidad: 'movimiento_caja', entidad_id: resultado.id,
      descripcion: `${textoBs(resultado.monto)} · ${resultado.concepto}`.slice(0, 500),
      datos_despues: { ...resultado },
    });
    avisarCaja(this.tiempoReal, ctx);
    return resultado;
  }

  private async crearMovimiento(
    op: OperacionesCaja,
    ctx: ContextoSolicitud,
    d: CrearMovimientoCaja,
    ahora: Date,
  ): Promise<MovimientoCajaDetalle> {
    const vigente = await op.turnoVigente();
    if (!vigente) throw errorSinTurno();
    const turno = await op.bloquearTurno(vigente.id);
    if (!turno || turno.estado !== 'ABIERTO') throw errorSinTurno();

    const motivos = await op.motivos(ctx.organizacionId);
    const motivo = d.motivoId
      ? motivos.find((m) => m.id === d.motivoId)
      : motivos.find((m) => m.tipo === 'SANGRIA_SALIDA');
    const tipo = d.clase === 'SANGRIA' ? 'SANGRIA_SALIDA' : motivo?.tipo;
    const motivoValido = motivo && TIPOS_MOVIMIENTO_POR_CLASE[d.clase].includes(motivo.tipo);
    if (!tipo || (d.motivoId && !motivoValido) || (d.clase !== 'SANGRIA' && !motivoValido)) {
      throw new ErrorNegocio('MOTIVO_INVALIDO', 'El motivo no corresponde a este movimiento.');
    }

    const monto = new Prisma.Decimal(d.monto.toFixed(2));

    // El límite del permiso es para ingresos y egresos; la sangría solo traslada a la caja fuerte
    if (d.clase !== 'SANGRIA' && !ctx.esPropietario) {
      const limite = limiteMovimientoCaja(ctx.permisos['caja.movimientos']);
      if (limite !== null && monto.gt(limite)) {
        throw new ErrorNegocio(
          'LIMITE_SUPERADO',
          `Tu límite para ingresos y egresos es ${textoBs(limite)}. Pide a un encargado que lo registre.`,
          HttpStatus.FORBIDDEN,
        );
      }
    }

    let autorizadoPor: string | null = null;
    const tope = motivo?.monto_requiere_autorizacion;
    if (tope != null && monto.gt(tope)) {
      if (!puede(ctx, 'caja.aprobar_diferencia')) {
        throw new ErrorNegocio(
          'REQUIERE_AUTORIZACION',
          `«${motivo!.nombre}» por más de ${textoBs(tope)} lo tiene que registrar un encargado.`,
          HttpStatus.FORBIDDEN,
        );
      }
      autorizadoPor = ctx.usuarioId;
    }

    const salida = d.clase !== 'INGRESO';
    if (salida) {
      const efectivo = await efectivoDelTurno(op, turno);
      if (monto.gt(efectivo.esperado)) {
        // Sin `caja.ver_esperado` el mensaje no dice cuánto hay: el arqueo sigue siendo ciego
        throw new ErrorNegocio(
          'EFECTIVO_INSUFICIENTE',
          puede(ctx, 'caja.ver_esperado')
            ? `En la caja debería haber ${textoBs(efectivo.esperado)}: no alcanza para sacar ${textoBs(monto)}.`
            : 'No hay efectivo suficiente en la caja para sacar ese monto.',
          HttpStatus.CONFLICT,
        );
      }
    }

    const datos = {
      turno_id: turno.id,
      caja_id: turno.caja_id,
      tipo,
      direccion: salida ? ('SALIDA' as const) : ('ENTRADA' as const),
      motivo_id: motivo?.id ?? null,
      monto,
      concepto: d.concepto,
      registrado_por_id: ctx.usuarioId,
      autorizado_por_id: autorizadoPor,
      fecha: ahora,
    };
    if (d.clase !== 'SANGRIA') return aMovimiento(await op.crearMovimiento(datos));

    const cajaFuerte = await op.cajaFuerte();
    if (!cajaFuerte) {
      throw new ErrorNegocio('SIN_CAJA_FUERTE', 'Esta sucursal no tiene una caja fuerte configurada.', HttpStatus.CONFLICT);
    }
    return aMovimiento(await op.crearSangria(datos, cajaFuerte.id));
  }
}

// ---------------------------------------------------------------------------
// Reglas comunes de caja (las usan también el arqueo, el cierre y los reportes)
// ---------------------------------------------------------------------------

export function puede(ctx: ContextoSolicitud, codigo: CodigoPermiso): boolean {
  return ctx.esPropietario === true || tienePermiso(ctx.permisos, codigo);
}

/**
 * Efectivo que debería haber en la gaveta:
 * fondo + cobros en efectivo confirmados + ingresos − egresos − sangrías.
 * QR, tarjeta y transferencia no entran.
 */
export function calcularEfectivo(
  fondoInicial: Prisma.Decimal,
  pagos: PagoTurnoFila[],
  movimientos: MovimientoFila[],
): EfectivoCalculado {
  const cero = new Prisma.Decimal(0);
  let cobros = cero;
  let ingresos = cero;
  let egresos = cero;
  let sangrias = cero;
  for (const p of pagos) {
    if (p.metodo_pago.afecta_efectivo && p.estado === 'CONFIRMADO') cobros = cobros.plus(p.monto);
  }
  for (const m of movimientos) {
    if (m.estado !== 'REGISTRADO' || m.origen !== 'CAJA') continue;
    if (m.direccion === 'ENTRADA') ingresos = ingresos.plus(m.monto);
    else if (m.tipo === 'SANGRIA_SALIDA') sangrias = sangrias.plus(m.monto);
    else egresos = egresos.plus(m.monto);
  }
  const esperado = fondoInicial.plus(cobros).plus(ingresos).minus(egresos).minus(sangrias);
  return { fondoInicial, cobros, ingresos, egresos, sangrias, esperado };
}

export async function efectivoDelTurno(op: OperacionesCaja, turno: TurnoCajaFila): Promise<EfectivoCalculado> {
  return calcularEfectivo(
    turno.fondo_inicial,
    await op.pagosDelTurno(turno.id),
    await op.movimientosDelTurno(turno.id, turno.caja_id),
  );
}

export function aEfectivo(e: EfectivoCalculado): EfectivoCaja {
  return {
    fondoInicial: Number(e.fondoInicial),
    cobros: Number(e.cobros),
    ingresos: Number(e.ingresos),
    egresos: Number(e.egresos),
    sangrias: Number(e.sangrias),
    esperado: Number(e.esperado),
  };
}

/** Los pagos rechazados o revertidos no son venta. */
const vigente = (p: PagoTurnoFila) => p.estado === 'CONFIRMADO' || p.estado === 'PENDIENTE';

/** Cobros por método, separando lo confirmado de lo que falta verificar. */
export function agruparVentas(pagos: PagoTurnoFila[]): VentaMetodo[] {
  const grupos = new Map<string, { metodo: PagoTurnoFila['metodo_pago']; pagos: PagoTurnoFila[] }>();
  for (const p of pagos.filter(vigente)) {
    const grupo = grupos.get(p.metodo_pago.codigo) ?? { metodo: p.metodo_pago, pagos: [] };
    grupo.pagos.push(p);
    grupos.set(p.metodo_pago.codigo, grupo);
  }
  const totales = (lista: PagoTurnoFila[]) => ({
    cantidad: lista.length,
    total: Number(sumarMontos(lista)),
  });
  return [...grupos.values()]
    .sort((a, b) => a.metodo.orden - b.metodo.orden)
    .map(({ metodo, pagos: lista }) => ({
      codigo: metodo.codigo,
      nombre: metodo.nombre,
      esEfectivo: metodo.afecta_efectivo,
      confirmado: totales(lista.filter((p) => p.estado === 'CONFIRMADO')),
      pendiente: totales(lista.filter((p) => p.estado === 'PENDIENTE')),
    }));
}

export function sumarMontos(pagos: PagoTurnoFila[]): Prisma.Decimal {
  return pagos.reduce((suma, p) => suma.plus(p.monto), new Prisma.Decimal(0));
}

export function pagosPendientes(pagos: PagoTurnoFila[]): PagoPendienteTurno[] {
  return pagos
    .filter((p) => p.estado === 'PENDIENTE')
    .map((p) => ({
      id: p.id,
      cuentaNumero: p.cuenta.numero,
      mesa: p.cuenta.mesa?.nombre ?? null,
      metodo: p.metodo_pago.nombre,
      monto: Number(p.monto),
      referencia: p.referencia,
      fecha: p.fecha.toISOString(),
    }));
}

/** Cuentas cobradas: una con pago mixto cuenta una sola vez. */
export function contarCobros(pagos: PagoTurnoFila[]): number {
  return new Set(pagos.filter(vigente).map((p) => p.cuenta_id)).size;
}

export function aMovimiento(m: MovimientoFila): MovimientoCajaDetalle {
  const esSangria = m.tipo === 'SANGRIA_SALIDA' || m.tipo === 'SANGRIA_ENTRADA';
  return {
    id: m.id,
    clase: esSangria ? 'SANGRIA' : m.direccion === 'ENTRADA' ? 'INGRESO' : 'EGRESO',
    tipo: m.tipo,
    direccion: m.direccion,
    monto: Number(m.monto),
    concepto: m.concepto,
    motivo: m.motivo?.nombre ?? null,
    registradoPor: nombreDe(m.registrado_por),
    autorizadoPor: m.autorizado_por ? nombreDe(m.autorizado_por) : null,
    fecha: m.fecha.toISOString(),
    anulado: m.estado === 'ANULADO',
  };
}

export function aTurnoCerrado(t: TurnoCerradoFila): TurnoCerradoCaja {
  const arqueo = t.arqueos[0];
  return {
    turnoId: t.id,
    numero: t.numero,
    caja: t.caja.nombre,
    cajero: nombreDe(t.cajero),
    cerradoPor: t.cerrado_por ? nombreDe(t.cerrado_por) : null,
    fechaOperativa: t.jornada.fecha_operativa.toISOString().slice(0, 10),
    abiertoEn: t.abierto_en.toISOString(),
    cerradoEn: t.cerrado_en?.toISOString() ?? null,
    estado: t.estado === 'CERRADO_CON_DIFERENCIA' ? 'CERRADO_CON_DIFERENCIA' : 'CERRADO',
    fondoInicial: Number(t.fondo_inicial),
    esperado: arqueo ? Number(arqueo.efectivo_esperado) : null,
    contado: arqueo ? Number(arqueo.efectivo_contado) : null,
    diferencia: arqueo ? Number(arqueo.diferencia) : null,
    estadoDiferencia: arqueo ? estadoDiferencia(Number(arqueo.diferencia)) : null,
    dentroTolerancia: arqueo ? arqueo.dentro_tolerancia : null,
  };
}

/** `parametro_sucursal.tolerancia_arqueo` en Bs, o el valor por defecto (igual que al cerrar). */
async function toleranciaActual(op: OperacionesCaja): Promise<Prisma.Decimal> {
  const valor = await op.parametro(PARAMETRO_TOLERANCIA_ARQUEO);
  const numero = typeof valor === 'number' || (typeof valor === 'string' && valor.trim()) ? Number(valor) : NaN;
  return new Prisma.Decimal(Number.isFinite(numero) && numero >= 0 ? numero : TOLERANCIA_ARQUEO_POR_DEFECTO);
}

/** Estado del turno. Lo esperado solo viaja con `caja.ver_esperado` (arqueo ciego). */
async function resumirTurno(
  op: OperacionesCaja,
  ctx: ContextoSolicitud,
  turno: TurnoCajaFila,
): Promise<ResumenTurnoCaja> {
  const pagos = await op.pagosDelTurno(turno.id);
  const movimientos = await op.movimientosDelTurno(turno.id, turno.caja_id);
  const cuentas = await op.cuentasAbiertasDelTurno(turno.id);
  return {
    id: turno.id,
    numero: turno.numero,
    estado: turno.estado === 'EN_ARQUEO' ? 'EN_ARQUEO' : 'ABIERTO',
    caja: { id: turno.caja_id, nombre: turno.caja.nombre, fondoEstandar: Number(turno.caja.fondo_estandar) },
    cajero: { id: turno.cajero_id, nombre: nombreDe(turno.cajero) },
    abiertoEn: turno.abierto_en.toISOString(),
    fechaOperativa: turno.jornada.fecha_operativa.toISOString().slice(0, 10),
    fondoInicial: Number(turno.fondo_inicial),
    cantidadCobros: contarCobros(pagos),
    cuentasAbiertas: cuentas.map((c) => ({ id: c.id, numero: c.numero, mesa: c.mesa?.nombre ?? null })),
    movimientos: movimientos.map(aMovimiento),
    pendientes: pagosPendientes(pagos),
    ...(puede(ctx, 'caja.ver_esperado')
      ? {
          esperado: {
            efectivo: aEfectivo(calcularEfectivo(turno.fondo_inicial, pagos, movimientos)),
            ventas: agruparVentas(pagos),
          },
        }
      : {}),
  };
}

/** Total de un conteo con los valores de la tabla `denominacion`: el cliente solo envía cantidades. */
export async function valorizarConteo(
  op: OperacionesCaja,
  lineas: LineaConteo[],
): Promise<{ total: Prisma.Decimal; detalles: DetalleConteo[] }> {
  const denominaciones = new Map((await op.denominaciones()).map((d) => [d.id, d]));
  let total = new Prisma.Decimal(0);
  const detalles: DetalleConteo[] = [];
  for (const { denominacionId, cantidad } of lineas) {
    const denominacion = denominaciones.get(denominacionId);
    if (!denominacion) {
      throw new ErrorNegocio('DENOMINACION_INVALIDA', 'El conteo tiene un billete o moneda que no existe.');
    }
    if (cantidad === 0) continue;
    const subtotal = denominacion.valor.mul(cantidad).toDecimalPlaces(2);
    total = total.plus(subtotal);
    detalles.push({ denominacion_id: denominacionId, cantidad, subtotal });
  }
  return { total, detalles };
}

interface ResultadoJornada {
  id: string;
  fecha: string;
  nueva: boolean;
  cerradaAnterior: { id: string; fecha: string } | null;
}

/**
 * La jornada del día contable (corte según la sucursal, 06:00 por defecto). Si quedó abierta la de
 * un día anterior se cierra: aquí ya se comprobó que la sucursal no tiene turnos abiertos.
 */
async function asegurarJornada(
  op: OperacionesCaja,
  sucursal: SucursalCajaFila,
  ahora: Date,
): Promise<ResultadoJornada> {
  const corte = sucursal.hora_corte_jornada.getUTCHours() * 60 + sucursal.hora_corte_jornada.getUTCMinutes();
  const fecha = new Date(`${fechaOperativa(ahora, sucursal.zona_horaria, corte)}T00:00:00.000Z`);
  const dia = (d: Date) => d.toISOString().slice(0, 10);

  const abierta = await op.jornadaAbierta();
  if (abierta && abierta.fecha_operativa >= fecha) {
    return { id: abierta.id, fecha: dia(abierta.fecha_operativa), nueva: false, cerradaAnterior: null };
  }
  if (abierta) await op.cerrarJornada(abierta.id, ahora);
  const cerradaAnterior = abierta ? { id: abierta.id, fecha: dia(abierta.fecha_operativa) } : null;

  const existente = await op.jornadaDeFecha(fecha);
  if (existente) {
    await op.reabrirJornada(existente.id);
    return { id: existente.id, fecha: dia(fecha), nueva: false, cerradaAnterior };
  }
  const nueva = await op.crearJornada(fecha, ahora);
  return { id: nueva.id, fecha: dia(fecha), nueva: true, cerradaAnterior };
}

function elegirCaja(cajas: CajaFila[], cajaId: string | undefined): CajaFila {
  if (cajaId) {
    const elegida = cajas.find((c) => c.id === cajaId);
    if (!elegida) throw new NoEncontrado('La caja');
    return elegida;
  }
  const primera = cajas[0];
  if (!primera) {
    throw new ErrorNegocio('SIN_CAJA', 'Esta sucursal no tiene una caja configurada.', HttpStatus.CONFLICT);
  }
  return primera;
}

function aCajaDisponible(c: CajaFila): CajaDisponible {
  return {
    id: c.id,
    codigo: c.codigo,
    nombre: c.nombre,
    fondoEstandar: Number(c.fondo_estandar),
    fondoAnterior: c.fondo_anterior == null ? null : Number(c.fondo_anterior),
  };
}

/**
 * Idempotencia: repetir la misma clave devuelve lo ya hecho; la misma clave con otro contenido
 * (u otro usuario) se rechaza. Sin clave, la operación corre en una transacción normal.
 */
export async function conClave<T>(
  caja: CajaModel,
  ctx: ContextoSolicitud,
  s: { clave: string | null; ruta: string; codigoEstado: number; contenido: unknown },
  ahora: Date,
  trabajo: (op: OperacionesCaja) => Promise<T>,
): Promise<{ resultado: T; repetida: boolean }> {
  const { clave } = s;
  if (!clave) return { resultado: await caja.transaccion(ctx.sucursalId, trabajo), repetida: false };

  const hash = createHash('sha256').update(JSON.stringify([s.ruta, ctx.usuarioId, s.contenido])).digest('hex');
  const previa = async () => {
    const fila = await caja.buscarClave(ctx.sucursalId, clave);
    if (!fila) return null;
    if (fila.hash_solicitud !== hash || fila.respuesta == null) {
      throw new ErrorNegocio(
        'CLAVE_REUTILIZADA',
        'Este envío ya se usó con otros datos. Revisa la caja antes de repetirlo.',
        HttpStatus.CONFLICT,
      );
    }
    return { resultado: fila.respuesta as unknown as T, repetida: true };
  };

  const hecha = await previa();
  if (hecha) return hecha;
  try {
    const resultado = await caja.transaccion(ctx.sucursalId, async (op) => {
      // Primero la clave: un segundo envío simultáneo espera aquí y luego no repite la operación
      await op.reservarClave({
        clave,
        hash_solicitud: hash,
        ruta: s.ruta.slice(0, 120),
        codigo_estado: s.codigoEstado,
        dispositivo_id: ctx.dispositivoId,
        creada_en: ahora,
      });
      const r = await trabajo(op);
      await op.guardarRespuestaClave(clave, r as unknown as Prisma.InputJsonValue);
      return r;
    });
    return { resultado, repetida: false };
  } catch (error) {
    if (esDuplicado(error)) {
      const repetida = await previa();
      if (repetida) return repetida;
    }
    throw error;
  }
}

/** La caja cambió: refresca la pantalla de caja y el turno que muestra el salón. */
export function avisarCaja(tiempoReal: EventosGateway, ctx: ContextoSolicitud): void {
  tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
  tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
}

export function errorSinTurno(): ErrorNegocio {
  return new ErrorNegocio('SIN_TURNO', 'No hay un turno de caja abierto.', HttpStatus.CONFLICT);
}

function errorTurnoAbierto(mensaje: string): ErrorNegocio {
  return new ErrorNegocio('TURNO_ABIERTO', mensaje, HttpStatus.CONFLICT);
}

export function textoBs(monto: number | Prisma.Decimal): string {
  return `Bs ${Number(monto).toFixed(2).replace('.', ',')}`;
}
