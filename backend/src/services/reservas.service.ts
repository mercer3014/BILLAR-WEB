import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_CAJA,
  EVENTOS_RESERVAS,
  EVENTOS_SALON,
  MAX_DURACION_RESERVA_MS,
  METODOS_PAGO_NO_DISPONIBLES,
  type ActualizarReserva,
  type AgendaReservasDia,
  type CrearReserva,
  type ListarReservas,
  type ReservaDetalle,
  type SenaReserva,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ReservasModel,
  type MesaReservaBloqueada,
  type OperacionesReserva,
  type ReservaFila,
} from '../models/reservas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import { exigirMesaActiva, textoMonto } from './cuentas.service.js';

const ESTADOS_VIGENTES = ['PENDIENTE', 'CONFIRMADA'] as const;

/** CAPA SERVICE: gestión de reservas (agenda del día, crear con seña opcional, editar, cancelar y no-show). */
@Injectable()
export class ReservasService {
  constructor(
    private readonly reservas: ReservasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async listar(ctx: ContextoSolicitud, d: ListarReservas, ahora: Date = new Date()): Promise<AgendaReservasDia> {
    const sucursal = await this.reservas.obtenerSucursal(ctx.sucursalId);
    if (!sucursal) throw new NoEncontrado('La sucursal');

    const fecha = d.fecha ?? fechaLocalIso(ahora, sucursal.zona_horaria);
    const { desde, hasta } = rangoDiaEnZona(fecha, sucursal.zona_horaria);
    const { mesas, reservas } = await this.reservas.listarDelDia(ctx.sucursalId, desde, hasta);

    return {
      fecha,
      zonaHoraria: sucursal.zona_horaria,
      mesas: mesas.map((m) => ({
        id: m.id,
        codigo: m.codigo,
        nombre: m.nombre,
        zona: m.zona?.nombre ?? null,
        cobraTiempo: m.tipo_mesa.cobra_tiempo,
        estadoFisico: m.estado_fisico,
      })),
      reservas: reservas.map(aReservaDetalle),
    };
  }

  async crear(ctx: ContextoSolicitud, d: CrearReserva, ahora: Date = new Date()): Promise<ReservaDetalle> {
    const iniciaEn = new Date(d.iniciaEn);
    const terminaEn = new Date(d.terminaEn);
    validarRango(iniciaEn, terminaEn);

    let creada: ReservaFila;
    try {
      creada = await this.reservas.transaccion(ctx.sucursalId, async (op) => {
        const mesa = await op.bloquearMesa(d.mesaId);
        if (!mesa) throw new NoEncontrado('La mesa');
        exigirMesaActiva(mesa);

        if (d.clienteId) {
          const cliente = await op.buscarCliente(d.clienteId);
          if (!cliente) throw new NoEncontrado('El cliente');
        }

        if (await op.existeSolape(mesa.id, iniciaEn, terminaEn)) {
          throw errorReservaSolapada();
        }

        let montoSena = new Prisma.Decimal(0);
        let pagoSenaId: string | null = null;
        let cuentaSenaId: string | null = null;

        if (d.sena) {
          const senaRegistrada = await registrarSena(op, ctx, mesa, d.clienteId ?? null, d.nombreContacto, d.sena, ahora);
          montoSena = senaRegistrada.monto;
          pagoSenaId = senaRegistrada.pagoId;
          cuentaSenaId = senaRegistrada.cuentaId;
        }

        const reserva = await op.crearReserva({
          mesa_id: mesa.id,
          cliente_id: d.clienteId ?? null,
          nombre_contacto: d.nombreContacto,
          telefono_contacto: d.telefonoContacto ?? null,
          inicia_en: iniciaEn,
          termina_en: terminaEn,
          personas: d.personas ?? null,
          monto_sena: montoSena,
          pago_sena_id: pagoSenaId,
          estado: d.estado,
          notas: d.notas ?? null,
          registrada_por_id: ctx.usuarioId,
        });

        if (cuentaSenaId) {
          await op.actualizarCuenta(cuentaSenaId, {
            estado: 'COBRADA',
            cerrada_en: ahora,
            reserva_id: reserva.id,
          });
        }

        return reserva;
      });
    } catch (error) {
      if (esErrorSolapeReserva(error)) throw errorReservaSolapada();
      throw error;
    }

    const detalle = aReservaDetalle(creada);
    await this.bitacora.registrar(ctx, {
      modulo: 'reservas',
      accion: 'crear',
      entidad: 'reserva',
      entidad_id: creada.id,
      descripcion: `Reserva ${detalle.mesa.nombre} · ${detalle.nombreContacto}${detalle.montoSena > 0 ? ` · seña ${textoMonto(detalle.montoSena)}` : ''}`,
      datos_despues: detalle as unknown as Prisma.InputJsonValue,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: detalle.mesa.id });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_RESERVAS.cambio, { reservaId: detalle.id });
    if (detalle.montoSena > 0) {
      this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
    }
    return detalle;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: ActualizarReserva): Promise<ReservaDetalle> {
    let resultado: { antes: ReservaDetalle; despues: ReservaDetalle };
    try {
      resultado = await this.reservas.transaccion(ctx.sucursalId, async (op) => {
        const actual = await op.bloquearReserva(id);
        if (!actual) throw new NoEncontrado('La reserva');
        if (actual.estado !== 'PENDIENTE' && actual.estado !== 'CONFIRMADA') {
          throw new ErrorNegocio(
            'RESERVA_NO_VIGENTE',
            'Solo se pueden editar reservas pendientes o confirmadas.',
            HttpStatus.CONFLICT,
          );
        }

        const mesaDestinoId = d.mesaId ?? actual.mesa_id;
        const mesasABloquear = [...new Set([actual.mesa_id, mesaDestinoId])].sort();
        const mesasBloqueadas = new Map<string, MesaReservaBloqueada | null>();
        for (const mesaId of mesasABloquear) {
          mesasBloqueadas.set(mesaId, await op.bloquearMesa(mesaId));
        }
        const mesaDestino = mesasBloqueadas.get(mesaDestinoId);
        if (!mesaDestino) throw new NoEncontrado('La mesa');
        exigirMesaActiva(mesaDestino);

        if (d.clienteId) {
          const cliente = await op.buscarCliente(d.clienteId);
          if (!cliente) throw new NoEncontrado('El cliente');
        }

        const iniciaEn = d.iniciaEn ? new Date(d.iniciaEn) : actual.inicia_en;
        const terminaEn = d.terminaEn ? new Date(d.terminaEn) : actual.termina_en;
        validarRango(iniciaEn, terminaEn);

        if (await op.existeSolape(mesaDestino.id, iniciaEn, terminaEn, actual.id)) {
          throw errorReservaSolapada();
        }

        const actualizada = await op.actualizarReserva(id, {
          ...(d.mesaId !== undefined ? { mesa_id: d.mesaId } : {}),
          ...(d.clienteId !== undefined ? { cliente_id: d.clienteId } : {}),
          ...(d.nombreContacto !== undefined ? { nombre_contacto: d.nombreContacto } : {}),
          ...(d.telefonoContacto !== undefined ? { telefono_contacto: d.telefonoContacto } : {}),
          ...(d.iniciaEn !== undefined ? { inicia_en: iniciaEn } : {}),
          ...(d.terminaEn !== undefined ? { termina_en: terminaEn } : {}),
          ...(d.personas !== undefined ? { personas: d.personas } : {}),
          ...(d.estado !== undefined ? { estado: d.estado } : {}),
          ...(d.notas !== undefined ? { notas: d.notas } : {}),
        });
        if (!actualizada) throw new NoEncontrado('La reserva');

        return { antes: aReservaDetalle(actual), despues: aReservaDetalle(actualizada) };
      });
    } catch (error) {
      if (esErrorSolapeReserva(error)) throw errorReservaSolapada();
      throw error;
    }

    await this.bitacora.registrar(ctx, {
      modulo: 'reservas',
      accion: 'editar',
      entidad: 'reserva',
      entidad_id: id,
      descripcion: `Reserva ${resultado.despues.mesa.nombre} · ${resultado.despues.nombreContacto}`,
      datos_antes: resultado.antes as unknown as Prisma.InputJsonValue,
      datos_despues: resultado.despues as unknown as Prisma.InputJsonValue,
    });
    for (const mesaId of new Set([resultado.antes.mesa.id, resultado.despues.mesa.id])) {
      this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId });
    }
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_RESERVAS.cambio, { reservaId: id });
    return resultado.despues;
  }

  cancelar(ctx: ContextoSolicitud, id: string): Promise<ReservaDetalle> {
    return this.cambiarEstadoFinal(ctx, id, 'CANCELADA', 'cancelar');
  }

  marcarNoShow(ctx: ContextoSolicitud, id: string): Promise<ReservaDetalle> {
    return this.cambiarEstadoFinal(ctx, id, 'NO_ASISTIO', 'no_show');
  }

  private async cambiarEstadoFinal(
    ctx: ContextoSolicitud,
    id: string,
    estado: 'CANCELADA' | 'NO_ASISTIO',
    accion: 'cancelar' | 'no_show',
  ): Promise<ReservaDetalle> {
    const { antes, despues } = await this.reservas.transaccion(ctx.sucursalId, async (op) => {
      const actual = await op.bloquearReserva(id);
      if (!actual) throw new NoEncontrado('La reserva');

      const actualizada = await op.cambiarEstadoReserva(id, [...ESTADOS_VIGENTES], estado);
      if (!actualizada) {
        throw new ErrorNegocio(
          'RESERVA_NO_VIGENTE',
          'Esta reserva ya fue cumplida, cancelada o marcada como no asistió.',
          HttpStatus.CONFLICT,
        );
      }
      return { antes: aReservaDetalle(actual), despues: aReservaDetalle(actualizada) };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'reservas',
      accion,
      entidad: 'reserva',
      entidad_id: id,
      descripcion: `Reserva ${despues.mesa.nombre} · ${despues.nombreContacto} → ${estado}`,
      datos_antes: { estado: antes.estado },
      datos_despues: { estado: despues.estado },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: despues.mesa.id });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_RESERVAS.cambio, { reservaId: id });
    return despues;
  }
}

/**
 * Registra la seña como un pago real del turno abierto (entra al arqueo) respaldado por una cuenta
 * de mostrador sin mesa para respetar `pago.cuenta_id NOT NULL`, `pago_solo_turno_abierto` y
 * `pago_no_supera_total` sin marcar ocupada ninguna mesa.
 */
async function registrarSena(
  op: OperacionesReserva,
  ctx: ContextoSolicitud,
  mesa: MesaReservaBloqueada,
  clienteId: string | null,
  contacto: string,
  sena: SenaReserva,
  ahora: Date,
): Promise<{ monto: Prisma.Decimal; pagoId: string; cuentaId: string }> {
  const turno = await exigirTurnoAbiertoReserva(op, ctx.usuarioId);
  const metodo = await op.metodoPago(ctx.organizacionId, sena.metodoPagoId);
  if (!metodo) {
    throw new ErrorNegocio('METODO_PAGO_INVALIDO', 'El método de pago de la seña no está disponible.');
  }
  if (METODOS_PAGO_NO_DISPONIBLES.includes(metodo.codigo)) {
    throw new ErrorNegocio('METODO_PAGO_INVALIDO', `${metodo.nombre} no se puede usar para cobrar una seña.`);
  }
  if (metodo.requiere_referencia && !sena.referencia) {
    throw new ErrorNegocio(
      'FALTA_REFERENCIA',
      `Escribe la referencia del pago de seña con ${metodo.nombre}.`,
      HttpStatus.BAD_REQUEST,
    );
  }

  const monto = new Prisma.Decimal(sena.monto.toFixed(2));
  let cambio = new Prisma.Decimal(0);
  if (metodo.afecta_efectivo && sena.montoRecibido !== undefined) {
    const recibido = new Prisma.Decimal(sena.montoRecibido.toFixed(2));
    if (recibido.lt(monto)) {
      throw new ErrorNegocio(
        'PAGO_INSUFICIENTE',
        `El efectivo recibido (${textoMonto(recibido)}) no cubre la seña de ${textoMonto(monto)}.`,
        HttpStatus.BAD_REQUEST,
      );
    }
    cambio = recibido.minus(monto).toDecimalPlaces(2);
  }

  const descripcion = `Seña reserva · ${mesa.nombre} · ${contacto}`.slice(0, 160);
  const cuenta = await op.crearCuenta({
    turno_id: turno.id,
    jornada_id: turno.jornada_id,
    numero: await op.siguienteNumeroCuenta(),
    origen: 'MOSTRADOR',
    mesa_id: null,
    cliente_id: clienteId,
    abierta_por_id: ctx.usuarioId,
    abierta_en: ahora,
    estado: 'ABIERTA',
    subtotal: monto,
    total: monto,
    total_pagado: monto,
    saldo: new Prisma.Decimal(0),
    observacion: descripcion,
  });

  await op.crearItem({
    cuenta_id: cuenta.id,
    tipo: 'SERVICIO',
    descripcion,
    cantidad: new Prisma.Decimal(1),
    precio_unitario: monto,
    subtotal: monto,
    agregado_por_id: ctx.usuarioId,
    agregado_en: ahora,
  });

  const pago = await op.crearPago({
    cuenta_id: cuenta.id,
    jornada_id: turno.jornada_id,
    turno_id: turno.id,
    metodo_pago_id: metodo.id,
    monto,
    monto_recibido: metodo.afecta_efectivo ? monto.plus(cambio) : null,
    cambio: metodo.afecta_efectivo ? cambio : new Prisma.Decimal(0),
    estado: metodo.afecta_efectivo ? 'CONFIRMADO' : 'PENDIENTE',
    confirmado_por_id: metodo.afecta_efectivo ? ctx.usuarioId : null,
    confirmado_en: metodo.afecta_efectivo ? ahora : null,
    referencia: sena.referencia || null,
    registrado_por_id: ctx.usuarioId,
    fecha: ahora,
  });

  return { monto, pagoId: pago.id, cuentaId: cuenta.id };
}

async function exigirTurnoAbiertoReserva(
  op: OperacionesReserva,
  usuarioId: string,
): Promise<{ id: string; jornada_id: string }> {
  const turno = await op.turnoAbierto(usuarioId);
  if (turno) return turno;
  if (!(await op.hayJornadaAbierta())) {
    throw new ErrorNegocio(
      'SIN_JORNADA',
      'Para cobrar una seña debe haber una jornada abierta en Caja.',
      HttpStatus.CONFLICT,
    );
  }
  throw new ErrorNegocio(
    'SIN_TURNO',
    'Para cobrar una seña debes tener un turno abierto en Caja.',
    HttpStatus.CONFLICT,
  );
}

function validarRango(iniciaEn: Date, terminaEn: Date): void {
  const diff = terminaEn.getTime() - iniciaEn.getTime();
  if (Number.isNaN(diff) || diff <= 0) {
    throw new ErrorNegocio(
      'RANGO_INVALIDO',
      'La hora de fin de la reserva debe ser posterior al inicio.',
      HttpStatus.BAD_REQUEST,
    );
  }
  if (diff > MAX_DURACION_RESERVA_MS) {
    throw new ErrorNegocio(
      'RANGO_INVALIDO',
      'La reserva no puede durar más de 24 horas.',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export function errorReservaSolapada(): ErrorNegocio {
  return new ErrorNegocio(
    'RESERVA_SOLAPADA',
    'Ya existe una reserva para esa mesa en ese horario. Elige otra hora o mesa.',
    HttpStatus.CONFLICT,
  );
}

/**
 * Detecta la violación de la restricción de exclusión `reserva_sin_solape` de PostgreSQL
 * (SQLSTATE `23P01` / `exclusion_violation`), ya sea directa o envuelta por Prisma.
 */
export function esErrorSolapeReserva(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as {
    code?: unknown;
    message?: unknown;
    meta?: Record<string, unknown>;
    cause?: unknown;
  };

  if (err.code === '23P01') return true;
  if (err.meta && typeof err.meta === 'object') {
    const metaTexto = JSON.stringify(err.meta);
    if (metaTexto.includes('23P01') || metaTexto.includes('reserva_sin_solape')) return true;
  }
  if (typeof err.message === 'string') {
    if (err.message.includes('reserva_sin_solape') || err.message.includes('23P01')) return true;
  }
  if (err.cause && err.cause !== error) {
    return esErrorSolapeReserva(err.cause);
  }
  return false;
}

function aReservaDetalle(r: ReservaFila): ReservaDetalle {
  return {
    id: r.id,
    mesa: {
      id: r.mesa.id,
      codigo: r.mesa.codigo,
      nombre: r.mesa.nombre,
      zona: r.mesa.zona?.nombre ?? null,
      cobraTiempo: r.mesa.tipo_mesa.cobra_tiempo,
    },
    cliente: r.cliente,
    nombreContacto: r.nombre_contacto,
    telefonoContacto: r.telefono_contacto,
    iniciaEn: r.inicia_en.toISOString(),
    terminaEn: r.termina_en.toISOString(),
    personas: r.personas,
    montoSena: Number(r.monto_sena),
    estado: r.estado,
    notas: r.notas,
    registradaPor: [r.registrada_por.persona.nombres, r.registrada_por.persona.apellidos]
      .filter(Boolean)
      .join(' '),
    creadoEn: r.creado_en.toISOString(),
  };
}

/** Fecha local AAAA-MM-DD de un instante en la zona horaria indicada. */
function fechaLocalIso(instante: Date, zonaHoraria: string): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zonaHoraria,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instante);
  const v = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? '00';
  return `${v('year')}-${v('month')}-${v('day')}`;
}

/** Calcula los límites UTC [desde, hasta) de un día calendario `AAAA-MM-DD` en la zona horaria dada. */
function rangoDiaEnZona(fecha: string, zonaHoraria: string): { desde: Date; hasta: Date } {
  const [anioStr, mesStr, diaStr] = fecha.split('-');
  const anio = Number(anioStr);
  const mes = Number(mesStr);
  const dia = Number(diaStr);

  const aInstanteLocal = (y: number, m: number, d: number): Date => {
    // Partimos de la medianoche UTC y corregimos por el desplazamiento real de la zona en ese instante
    const aprox = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
    const offset = desplazamientoZonaMs(aprox, zonaHoraria);
    const corregido = new Date(aprox.getTime() - offset);
    const offsetFinal = desplazamientoZonaMs(corregido, zonaHoraria);
    return new Date(aprox.getTime() - offsetFinal);
  };

  const desde = aInstanteLocal(anio, mes, dia);
  const siguiente = new Date(Date.UTC(anio, mes - 1, dia + 1));
  const hasta = aInstanteLocal(siguiente.getUTCFullYear(), siguiente.getUTCMonth() + 1, siguiente.getUTCDate());
  return { desde, hasta };
}

function desplazamientoZonaMs(instante: Date, zonaHoraria: string): number {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaHoraria,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instante);
  const n = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  const comoUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour') % 24, n('minute'), n('second'));
  return comoUtc - instante.getTime();
}
