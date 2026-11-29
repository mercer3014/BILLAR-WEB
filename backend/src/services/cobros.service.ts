import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_SALON,
  METODOS_PAGO_NO_DISPONIBLES,
  repartirPagos,
  repartirPagosParciales,
  type CobrarCuenta,
  type ErrorReparto,
  type ErrorRepartoParcial,
  type PagoAplicado,
  type PagoEntrante,
  type ResultadoCobro,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  CuentasModel,
  type ClienteFiadoFila,
  type MetodoPagoFila,
  type OperacionesCuenta,
} from '../models/cuentas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import { puede } from './caja.service.js';
import { armarTicket } from './comprobantes.service.js';
import {
  aPagoDetalle,
  calcularCuenta,
  esDuplicado,
  exigirCuentaAbierta,
  exigirTurnoAbierto,
  textoMonto,
  type PartidaCalculada,
} from './cuentas.service.js';

type DatosCobro = Pick<CobrarCuenta, 'pagos' | 'totalEsperado' | 'fiado'>;

interface Credito {
  cliente: ClienteFiadoFila;
  monto: Prisma.Decimal;
  /** Lo que el cliente pasa a deber en total */
  deudaTotal: Prisma.Decimal;
}

/**
 * CAPA SERVICE: cobro de una cuenta. Todo ocurre en una transacción: se cierra el tiempo,
 * se registran los pagos y se libera la mesa, o no pasa nada.
 * Es idempotente: repetir la misma clave devuelve el cobro ya hecho.
 */
@Injectable()
export class CobrosService {
  constructor(
    private readonly cuentas: CuentasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async cobrar(
    ctx: ContextoSolicitud,
    cuentaId: string,
    d: DatosCobro,
    clave: string,
    ahora: Date = new Date(),
  ): Promise<ResultadoCobro> {
    if (d.fiado && !puede(ctx, 'cuentas.fiar')) {
      throw new ErrorNegocio('SIN_PERMISO', 'No tienes permiso para fiar cuentas.', HttpStatus.FORBIDDEN);
    }
    const hash = huellaSolicitud(cuentaId, d);
    const previa = await this.respuestaPrevia(ctx, clave, hash);
    if (previa) return previa;

    let resultado: ResultadoCobro;
    try {
      resultado = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
        // Primero la clave: un segundo envío simultáneo espera aquí y luego no repite el cobro
        await op.reservarClave({
          clave,
          hash_solicitud: hash,
          ruta: `cuentas/${cuentaId}/cobrar`,
          codigo_estado: HttpStatus.OK,
          dispositivo_id: ctx.dispositivoId,
          creada_en: ahora,
        });
        const cobro = await this.registrarCobro(op, ctx, cuentaId, d, clave, ahora);
        await op.guardarRespuestaClave(clave, cobro as unknown as Prisma.InputJsonValue);
        return cobro;
      });
    } catch (error) {
      if (esDuplicado(error)) {
        const repetida = await this.respuestaPrevia(ctx, clave, hash);
        if (repetida) return repetida;
      }
      throw error;
    }

    const { fiado } = resultado;
    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas', accion: fiado ? 'fiar' : 'cobrar', entidad: 'cuenta', entidad_id: cuentaId,
      descripcion: fiado
        ? `Cuenta N.º ${resultado.numero} · ${textoMonto(fiado.monto)} fiado a ${fiado.cliente}`
        : `Cuenta N.º ${resultado.numero} · ${textoMonto(resultado.total)}`,
      datos_despues: resultado as unknown as Prisma.InputJsonValue,
    });
    if (resultado.mesaId) {
      this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: resultado.mesaId });
    } else {
      this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
    }
    return resultado;
  }

  /** Cobro ya registrado con esta clave. La misma clave con otro contenido se rechaza. */
  private async respuestaPrevia(ctx: ContextoSolicitud, clave: string, hash: string): Promise<ResultadoCobro | null> {
    const fila = await this.cuentas.buscarClave(ctx.sucursalId, clave);
    if (!fila) return null;
    if (fila.hash_solicitud !== hash || fila.respuesta == null) {
      throw new ErrorNegocio(
        'CLAVE_REUTILIZADA',
        'Esta clave de cobro ya se usó con otros datos. Revisa la cuenta antes de cobrar de nuevo.',
        HttpStatus.CONFLICT,
      );
    }
    return fila.respuesta as unknown as ResultadoCobro;
  }

  private async registrarCobro(
    op: OperacionesCuenta,
    ctx: ContextoSolicitud,
    cuentaId: string,
    d: DatosCobro,
    clave: string,
    ahora: Date,
  ): Promise<ResultadoCobro> {
    const cuenta = exigirCuentaAbierta(await op.bloquearCuenta(cuentaId));
    const turno = await exigirTurnoAbierto(op, ctx.usuarioId);
    const c = calcularCuenta(cuenta, ahora);

    // El importe del cliente solo sirve para no cobrar un total distinto del que vio el cajero
    if (d.totalEsperado !== undefined && !c.saldo.equals(new Prisma.Decimal(d.totalEsperado.toFixed(2)))) {
      throw new ErrorNegocio(
        'TOTAL_CAMBIO',
        `El total cambió a ${textoMonto(c.saldo)}. Revisa y vuelve a confirmar.`,
        HttpStatus.CONFLICT,
      );
    }

    const metodos = await this.validarMetodos(op, ctx, d);
    const entrantes = d.pagos.map((p, i) => ({
      esEfectivo: metodos[i]!.afecta_efectivo,
      monto: p.monto,
      montoRecibido: p.montoRecibido,
    }));
    const { pagos, cambio, credito } = d.fiado
      ? await this.repartirConFiado(op, d.fiado.clienteId, c.saldo, entrantes)
      : repartirCompleto(c.saldo, entrantes);

    for (const partida of c.enCurso) {
      await this.cerrarPartida(op, ctx, cuentaId, partida, cuenta.mesa?.nombre, ahora);
    }

    // Los pagos exigen la cuenta todavía abierta y con su total definitivo
    const pagadoAhora = pagos.reduce((suma, p) => suma.plus(p.monto.toFixed(2)), new Prisma.Decimal(0));
    await op.actualizarCuenta(cuentaId, {
      subtotal: c.subtotal,
      total: c.total,
      total_pagado: c.pagado.plus(pagadoAhora),
      saldo: credito?.monto ?? 0,
      ...(credito
        ? {
            cliente_id: credito.cliente.id,
            documento_cliente: credito.cliente.numero_documento,
            complemento_cliente: credito.cliente.complemento,
            razon_social_cliente: credito.cliente.razon_social,
          }
        : {}),
    });
    for (const [i, pago] of pagos.entries()) {
      const efectivo = metodos[i]!.afecta_efectivo;
      await op.crearPago({
        cuenta_id: cuentaId,
        jornada_id: turno.jornada_id,
        turno_id: turno.id,
        metodo_pago_id: metodos[i]!.id,
        monto: new Prisma.Decimal(pago.monto.toFixed(2)),
        monto_recibido: pago.montoRecibido == null ? null : new Prisma.Decimal(pago.montoRecibido.toFixed(2)),
        cambio: new Prisma.Decimal(pago.cambio.toFixed(2)),
        // QR y tarjeta quedan pendientes hasta verificarlos (módulo de caja)
        estado: efectivo ? 'CONFIRMADO' : 'PENDIENTE',
        confirmado_por_id: efectivo ? ctx.usuarioId : null,
        confirmado_en: efectivo ? ahora : null,
        referencia: d.pagos[i]!.referencia || null,
        // La columna es única: solo el primer pago lleva la clave del cobro
        clave_idempotencia: i === 0 ? clave : null,
        registrado_por_id: ctx.usuarioId,
        fecha: ahora,
      });
    }
    const estado = credito ? ('CREDITO' as const) : ('COBRADA' as const);
    await op.actualizarCuenta(cuentaId, { estado, cerrada_en: ahora });

    const cerrada = await op.leerCuenta(cuentaId);
    if (!cerrada) throw new NoEncontrado('La cuenta');
    const fiado = credito
      ? { cliente: credito.cliente.nombre, monto: Number(credito.monto), deudaTotal: Number(credito.deudaTotal) }
      : null;
    const ticket = await op.siguienteNumeroTicket();
    const contenido = armarTicket(cerrada, await op.emisorTicket(ctx.usuarioId), {
      numeroTicket: ticket,
      fecha: ahora,
      cambio,
      fiado,
    });
    await op.crearComprobante({
      cuenta_id: cuentaId,
      tipo: 'TICKET',
      numero: ticket,
      total: c.total,
      contenido: contenido as unknown as Prisma.InputJsonValue,
      documento_cliente: credito?.cliente.numero_documento ?? null,
      razon_social: credito?.cliente.razon_social ?? null,
      emitido_en: ahora,
    });

    return {
      cuentaId,
      numero: cuenta.numero,
      mesaId: cuenta.mesa_id,
      total: Number(c.total),
      cambio,
      pagos: cerrada.pagos.map(aPagoDetalle),
      cobradaEn: ahora.toISOString(),
      estado,
      fiado: fiado && credito ? { clienteId: credito.cliente.id, ...fiado } : null,
      ticket,
    };
  }

  /** Lo que los pagos no cubren queda a cuenta del cliente, sin pasar de su límite. */
  private async repartirConFiado(
    op: OperacionesCuenta,
    clienteId: string,
    saldo: Prisma.Decimal,
    entrantes: PagoEntrante[],
  ): Promise<Reparto> {
    const reparto = repartirPagosParciales(Number(saldo), entrantes);
    if (!reparto.ok) throw errorRepartoParcial(reparto.error);

    // Con la fila del cliente bloqueada: dos cobros a la vez no pasan juntos el límite
    const cliente = await op.bloquearCliente(clienteId);
    if (!cliente) throw new NoEncontrado('El cliente');
    const monto = new Prisma.Decimal(reparto.credito.toFixed(2));
    const deuda = await op.deudaCliente(cliente.id);
    const deudaTotal = deuda.plus(monto);
    if (deudaTotal.gt(cliente.limite_credito)) {
      throw new ErrorNegocio(
        'LIMITE_CREDITO',
        `${cliente.nombre} no tiene crédito suficiente: su límite es ${textoMonto(cliente.limite_credito)}, ` +
          `ya debe ${textoMonto(deuda)} y quieres fiar ${textoMonto(monto)}.`,
        HttpStatus.CONFLICT,
      );
    }
    return { pagos: reparto.pagos, cambio: 0, credito: { cliente, monto, deudaTotal } };
  }

  /** Un método por pago, en el mismo orden. */
  private async validarMetodos(
    op: OperacionesCuenta,
    ctx: ContextoSolicitud,
    d: DatosCobro,
  ): Promise<MetodoPagoFila[]> {
    const filas = await op.metodosPago(ctx.organizacionId, [...new Set(d.pagos.map((p) => p.metodoPagoId))]);
    return d.pagos.map((pago) => {
      const metodo = filas.find((m) => m.id === pago.metodoPagoId);
      if (!metodo) throw new ErrorNegocio('METODO_PAGO_INVALIDO', 'El método de pago no está disponible.');
      if (METODOS_PAGO_NO_DISPONIBLES.includes(metodo.codigo)) {
        throw new ErrorNegocio('METODO_PAGO_INVALIDO', `${metodo.nombre} todavía no se puede usar al cobrar.`);
      }
      if (metodo.requiere_referencia && !pago.referencia) {
        throw new ErrorNegocio(
          'FALTA_REFERENCIA',
          `Escribe la referencia del pago con ${metodo.nombre}.`,
          HttpStatus.BAD_REQUEST,
        );
      }
      return metodo;
    });
  }

  private async cerrarPartida(
    op: OperacionesCuenta,
    ctx: ContextoSolicitud,
    cuentaId: string,
    { sesion, calculo, monto }: PartidaCalculada,
    nombreMesa: string | undefined,
    ahora: Date,
  ): Promise<void> {
    await op.cerrarPausas(sesion.id, ahora);
    await op.actualizarSesion(sesion.id, {
      estado: 'FINALIZADA',
      termina_en: ahora,
      minutos_jugados: calculo.minutosJugados,
      minutos_cobrados: calculo.minutosCobrados,
      monto_tiempo: monto,
    });
    if (monto.lte(0)) return;
    const { minutosJugados, minutosCobrados } = calculo;
    const minutos =
      minutosJugados === minutosCobrados
        ? `${minutosJugados} min`
        : `${minutosJugados} min (se cobran ${minutosCobrados})`;
    await op.crearItem({
      cuenta_id: cuentaId,
      tipo: 'TIEMPO',
      sesion_mesa_id: sesion.id,
      descripcion: `Tiempo ${nombreMesa ?? 'de mesa'} · ${minutos}`.slice(0, 160),
      cantidad: 1,
      precio_unitario: monto,
      subtotal: monto,
      agregado_por_id: ctx.usuarioId,
      agregado_en: ahora,
    });
  }
}

/** Para reconocer si una clave repetida llega con el mismo cobro. */
function huellaSolicitud(cuentaId: string, d: DatosCobro): string {
  const contenido = [
    cuentaId,
    d.totalEsperado ?? null,
    d.pagos.map((p) => [p.metodoPagoId, p.monto ?? null, p.montoRecibido ?? null, p.referencia || null]),
    d.fiado?.clienteId ?? null,
  ];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}

interface Reparto {
  pagos: PagoAplicado[];
  cambio: number;
  credito: Credito | null;
}

/** Sin fiado, los pagos tienen que cubrir todo lo que falta. */
function repartirCompleto(saldo: Prisma.Decimal, entrantes: PagoEntrante[]): Reparto {
  const reparto = repartirPagos(Number(saldo), entrantes);
  if (!reparto.ok) throw errorReparto(reparto.error, saldo);
  return { pagos: reparto.pagos, cambio: reparto.cambio, credito: null };
}

function errorReparto(error: ErrorReparto, total: Prisma.Decimal): ErrorNegocio {
  const mensajes: Record<ErrorReparto, [string, string]> = {
    INSUFICIENTE: ['PAGO_INSUFICIENTE', `Los pagos no cubren el total de ${textoMonto(total)}.`],
    EXCEDIDO: ['PAGO_EXCEDIDO', `El pago supera el total de ${textoMonto(total)}. Solo el efectivo recibe cambio.`],
    FALTA_MONTO: ['PAGO_SIN_MONTO', 'Indica el monto de cada pago.'],
    PAGO_SOBRANTE: ['PAGO_SOBRANTE', 'Hay pagos de más para esta cuenta.'],
  };
  const [codigo, mensaje] = mensajes[error];
  return new ErrorNegocio(codigo, mensaje, HttpStatus.BAD_REQUEST);
}

function errorRepartoParcial(error: ErrorRepartoParcial): ErrorNegocio {
  const mensajes: Record<ErrorRepartoParcial, [string, string]> = {
    EXCEDIDO: ['PAGO_EXCEDIDO', 'Los pagos superan lo que falta cobrar.'],
    FALTA_MONTO: ['PAGO_SIN_MONTO', 'Indica el monto de cada pago.'],
    PAGO_SOBRANTE: ['PAGO_SOBRANTE', 'Usa un solo pago en efectivo.'],
    SIN_SALDO: ['FIADO_SIN_SALDO', 'Los pagos cubren todo: no queda nada para fiar.'],
  };
  const [codigo, mensaje] = mensajes[error];
  return new ErrorNegocio(codigo, mensaje, HttpStatus.BAD_REQUEST);
}
