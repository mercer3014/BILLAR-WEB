import { Injectable } from '@nestjs/common';
import {
  calcularCobroTiempo,
  type CruceFranja,
  type EstadoSalonMesa,
  type FranjaTarifa,
  type MesaSalon,
  type ModalidadTarifa,
  type PartidaEnCurso,
  type ResultadoCalculoTiempo,
  type ResumenSalon,
  type TarifaAplicada,
} from '@taco/shared';
import { NoEncontrado } from '../errors/error-negocio.js';
import {
  SalonModel,
  type CuentaAbiertaSalonFila,
  type MesaSalonFila,
  type ReservaSalonFila,
} from '../models/salon.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

const VENTANA_RESERVA_MS = 60 * 60_000;

interface HoraLocal {
  diaSemana: number; // 1 = lunes … 7 = domingo
  minutoDelDia: number; // 0 … 1439
}

interface PartidaActivaCalculada {
  sesion: CuentaAbiertaSalonFila['sesiones_mesa'][number];
  cuenta: CuentaAbiertaSalonFila;
  tarifaAplicada: TarifaAplicada;
  calculo: ResultadoCalculoTiempo;
  consumo: number;
}

/**
 * CAPA SERVICE: construye la fotografía en vivo del salón de la sucursal de la sesión.
 * Calcula estados, precios vigentes según la zona horaria de la sucursal y métricas en Bs.
 */
@Injectable()
export class SalonService {
  constructor(private readonly salonModel: SalonModel) {}

  async obtenerResumen(ctx: ContextoSolicitud, ahora: Date = new Date()): Promise<ResumenSalon> {
    const sucursal = await this.salonModel.buscarSucursal(ctx.sucursalId);
    if (!sucursal) throw new NoEncontrado('La sucursal');

    const finJornada = calcularFinJornadaOperativa(ahora, sucursal.zona_horaria, sucursal.hora_corte_jornada);
    const { turno, mesas, cuentasAbiertas, reservas } = await this.salonModel.cargarOperacion(
      ctx.sucursalId,
      ahora,
      finJornada,
    );

    const horaLocalAhora = obtenerHoraLocal(ahora, sucursal.zona_horaria);

    // Indexar partidas activas, cuentas abiertas por mesa y sumar saldo por cobrar
    const partidaPorMesa = new Map<string, PartidaActivaCalculada>();
    const mesasConCuentaAbierta = new Set<string>();
    const cuentaPorMesa = new Map<string, { cuentaId: string; abiertaEn: string; consumo: number }>();
    let porCobrarCentavos = 0;

    for (const cuenta of cuentasAbiertas) {
      let consumoProductosCentavos = 0;
      let totalItemsActivosCentavos = 0;
      const sesionesConItemTiempo = new Set<string>();

      for (const item of cuenta.items) {
        const subtotalCentavos = decimalACentavos(item.subtotal);
        totalItemsActivosCentavos += subtotalCentavos;
        if (item.tipo === 'PRODUCTO') {
          consumoProductosCentavos += subtotalCentavos;
        }
        if (item.tipo === 'TIEMPO' && item.sesion_mesa_id) {
          sesionesConItemTiempo.add(item.sesion_mesa_id);
        }
      }

      let tiempoCuentaCentavos = 0;

      for (const sesion of cuenta.sesiones_mesa) {
        if (sesion.estado === 'EN_JUEGO' || sesion.estado === 'PAUSADA') {
          const tarifaAplicada = normalizarTarifaAplicada(sesion.tarifa_aplicada, sucursal.zona_horaria);
          const calculo = calcularCobroTiempo({
            inicio: sesion.inicia_en,
            fin: ahora,
            pausas: sesion.pausas.map((p) => ({ inicio: p.inicia_en, fin: p.termina_en })),
            modalidad: sesion.modalidad,
            minutosContratados: sesion.minutos_contratados,
            tarifa: tarifaAplicada,
          });

          if (!sesionesConItemTiempo.has(sesion.id)) {
            tiempoCuentaCentavos += aCentavos(calculo.monto);
          }

          partidaPorMesa.set(sesion.mesa_id, {
            sesion,
            cuenta,
            tarifaAplicada,
            calculo,
            consumo: consumoProductosCentavos / 100,
          });
        } else if (cuenta.origen === 'MESA') {
          mesasConCuentaAbierta.add(sesion.mesa_id);
        }
      }

      // La cuenta sabe en qué mesa está (incluye mesas de solo consumo, sin partida)
      if (cuenta.mesa_id) {
        mesasConCuentaAbierta.add(cuenta.mesa_id);
        cuentaPorMesa.set(cuenta.mesa_id, {
          cuentaId: cuenta.id,
          abiertaEn: cuenta.abierta_en.toISOString(),
          consumo: consumoProductosCentavos / 100,
        });
      }

      if (cuenta.origen === 'MESA' && cuenta.reserva?.mesa_id) {
        mesasConCuentaAbierta.add(cuenta.reserva.mesa_id);
      }

      const saldoCuentaCentavos = Math.max(
        0,
        tiempoCuentaCentavos +
          totalItemsActivosCentavos -
          decimalACentavos(cuenta.descuento_total) -
          decimalACentavos(cuenta.total_pagado),
      );
      porCobrarCentavos += saldoCuentaCentavos;
    }

    // Próxima reserva de hoy por mesa (ya vienen ordenadas por `inicia_en ASC`)
    const reservaPorMesa = new Map<string, ReservaSalonFila>();
    for (const reserva of reservas) {
      if (!reservaPorMesa.has(reserva.mesa_id)) {
        reservaPorMesa.set(reserva.mesa_id, reserva);
      }
    }

    let mesasActivas = 0;
    let mesasEnUso = 0;

    const mesasSalon: MesaSalon[] = mesas.map((mesa) => {
      if (mesa.estado_fisico === 'ACTIVA') mesasActivas += 1;

      const partidaInfo = partidaPorMesa.get(mesa.id) ?? null;
      const proximaReserva = reservaPorMesa.get(mesa.id) ?? null;
      const tieneCuentaAbierta = mesasConCuentaAbierta.has(mesa.id);

      const estado = resolverEstadoMesa(mesa, partidaInfo, tieneCuentaAbierta, proximaReserva, ahora);
      if (estado === 'OCUPADA' || estado === 'EXCEDIDA' || estado === 'PAUSADA') {
        mesasEnUso += 1;
      }

      const partida: PartidaEnCurso | null = partidaInfo
        ? {
            sesionId: partidaInfo.sesion.id,
            cuentaId: partidaInfo.cuenta.id,
            iniciaEn: partidaInfo.sesion.inicia_en.toISOString(),
            modalidad: partidaInfo.sesion.modalidad,
            minutosContratados: partidaInfo.sesion.minutos_contratados,
            jugadores: partidaInfo.sesion.jugadores,
            pausas: partidaInfo.sesion.pausas.map((p) => ({
              inicio: p.inicia_en.toISOString(),
              fin: p.termina_en ? p.termina_en.toISOString() : null,
            })),
            tarifaAplicada: partidaInfo.tarifaAplicada,
            consumo: partidaInfo.consumo,
            cliente: partidaInfo.cuenta.cliente?.nombre ?? null,
          }
        : null;

      return {
        id: mesa.id,
        codigo: mesa.codigo,
        nombre: mesa.nombre,
        descripcion: mesa.descripcion,
        tipo: {
          codigo: mesa.tipo_mesa.codigo,
          nombre: mesa.tipo_mesa.nombre,
          cobraTiempo: mesa.tipo_mesa.cobra_tiempo,
        },
        zona: mesa.zona ? { id: mesa.zona.id, nombre: mesa.zona.nombre } : null,
        colorInsignia: mesa.color_insignia,
        imagen: mesa.imagen?.ruta ?? null,
        orden: mesa.orden,
        version: mesa.version,
        precioHoraActual: calcularPrecioHoraActual(mesa, horaLocalAhora),
        estado,
        partida,
        cuentaAbierta: cuentaPorMesa.get(mesa.id) ?? null,
        reserva: proximaReserva
          ? {
              id: proximaReserva.id,
              iniciaEn: proximaReserva.inicia_en.toISOString(),
              terminaEn: proximaReserva.termina_en.toISOString(),
              contacto: proximaReserva.nombre_contacto,
              personas: proximaReserva.personas,
            }
          : null,
      };
    });

    return {
      sucursal: { id: sucursal.id, nombre: sucursal.nombre },
      ahoraServidor: ahora.toISOString(),
      turno: turno
        ? {
            id: turno.id,
            numero: turno.numero,
            abiertoEn: turno.abierto_en.toISOString(),
            caja: turno.caja.nombre,
          }
        : null,
      mesas: mesasSalon,
      metricas: {
        porCobrar: porCobrarCentavos / 100,
        mesasEnUso,
        mesasActivas,
      },
    };
  }
}

function resolverEstadoMesa(
  mesa: MesaSalonFila,
  partida: PartidaActivaCalculada | null,
  tieneCuentaAbierta: boolean,
  proximaReserva: ReservaSalonFila | null,
  ahora: Date,
): EstadoSalonMesa {
  if (mesa.estado_fisico === 'INACTIVA') return 'INACTIVA';
  if (mesa.estado_fisico === 'MANTENIMIENTO') return 'MANTENIMIENTO';

  if (partida) {
    const tienePausaAbierta =
      partida.sesion.estado === 'PAUSADA' || partida.sesion.pausas.some((p) => p.termina_en === null);
    if (tienePausaAbierta) return 'PAUSADA';

    if (
      (partida.sesion.modalidad === 'FIJO' || partida.sesion.modalidad === 'PREPAGO') &&
      partida.calculo.excedeContratado
    ) {
      return 'EXCEDIDA';
    }

    return 'OCUPADA';
  }

  if (tieneCuentaAbierta) return 'OCUPADA';

  if (
    proximaReserva &&
    proximaReserva.inicia_en.getTime() <= ahora.getTime() + VENTANA_RESERVA_MS &&
    proximaReserva.termina_en.getTime() > ahora.getTime()
  ) {
    return 'RESERVADA';
  }

  return 'LIBRE';
}

function obtenerHoraLocal(instante: Date, zonaHoraria: string): HoraLocal {
  const formato = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaHoraria,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  });
  const partes = formato.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  const diaUtc = new Date(Date.UTC(valor('year'), valor('month') - 1, valor('day'))).getUTCDay();
  const hora = valor('hour') % 24;
  return {
    diaSemana: diaUtc === 0 ? 7 : diaUtc,
    minutoDelDia: hora * 60 + valor('minute'),
  };
}

/** Calcula cuándo termina la jornada operativa actual según la hora de corte de la sucursal. */
function calcularFinJornadaOperativa(ahora: Date, zonaHoraria: string, horaCorte: Date): Date {
  const local = obtenerHoraLocal(ahora, zonaHoraria);
  const minCorte = horaCorte.getUTCHours() * 60 + horaCorte.getUTCMinutes();
  const minutosRestantes =
    local.minutoDelDia < minCorte ? minCorte - local.minutoDelDia : 1440 - local.minutoDelDia + minCorte;
  return new Date(ahora.getTime() + minutosRestantes * 60_000);
}

function calcularPrecioHoraActual(mesa: MesaSalonFila, horaLocal: HoraLocal): number | null {
  if (!mesa.tipo_mesa.cobra_tiempo) return null;
  if (!mesa.tarifa || mesa.tarifa.estado !== 'ACTIVO' || mesa.tarifa.modalidad === 'SIN_TIEMPO') return null;

  const { franjas } = mesa.tarifa;
  if (franjas.length === 0) return null;

  for (const franja of franjas) {
    const desde = franja.hora_inicio.getUTCHours() * 60 + franja.hora_inicio.getUTCMinutes();
    const hasta = franja.hora_fin.getUTCHours() * 60 + franja.hora_fin.getUTCMinutes();
    if (franjaCubreHora(franja.dias_semana, desde, hasta, horaLocal)) {
      return Number(franja.precio_hora);
    }
  }

  // Respaldo consistente con tarifa.rule.ts: si ninguna franja cubre la hora, usar la más cara
  return Math.max(...franjas.map((f) => Number(f.precio_hora)));
}

function franjaCubreHora(diasSemana: number[], desde: number, hasta: number, hora: HoraLocal): boolean {
  const { diaSemana, minutoDelDia } = hora;
  if (desde < hasta) {
    return diasSemana.includes(diaSemana) && minutoDelDia >= desde && minutoDelDia < hasta;
  }
  const diaAnterior = diaSemana === 1 ? 7 : diaSemana - 1;
  return (
    (minutoDelDia >= desde && diasSemana.includes(diaSemana)) ||
    (minutoDelDia < hasta && diasSemana.includes(diaAnterior))
  );
}

function normalizarTarifaAplicada(raw: unknown, zonaHorariaFallback: string): TarifaAplicada {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const franjasCrudas = Array.isArray(obj.franjas) ? obj.franjas : [];
  const franjas: FranjaTarifa[] = franjasCrudas.map((item) => {
    const f = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      nombre: typeof f.nombre === 'string' ? f.nombre : 'General',
      diasSemana: Array.isArray(f.diasSemana) ? f.diasSemana.map(Number) : [1, 2, 3, 4, 5, 6, 7],
      horaInicio: typeof f.horaInicio === 'string' ? f.horaInicio : '00:00',
      horaFin: typeof f.horaFin === 'string' ? f.horaFin : '00:00',
      precioHora: Number(f.precioHora ?? 0),
    };
  });

  const modalidad =
    obj.modalidad === 'POR_HORA' || obj.modalidad === 'PAQUETE' || obj.modalidad === 'SIN_TIEMPO'
      ? (obj.modalidad as ModalidadTarifa)
      : 'POR_HORA';

  const cruceFranja: CruceFranja = obj.cruceFranja === 'PRECIO_INICIO' ? 'PRECIO_INICIO' : 'PRORRATEO';

  return {
    modalidad,
    minutosBloque: Number(obj.minutosBloque ?? 15),
    minutosTolerancia: Number(obj.minutosTolerancia ?? 5),
    minutosMinimo: Number(obj.minutosMinimo ?? 30),
    redondeo: Number(obj.redondeo ?? 0.5),
    precioPaquete: obj.precioPaquete != null ? Number(obj.precioPaquete) : null,
    minutosPaquete: obj.minutosPaquete != null ? Number(obj.minutosPaquete) : null,
    franjas,
    cruceFranja,
    zonaHoraria: typeof obj.zonaHoraria === 'string' && obj.zonaHoraria.length > 0 ? obj.zonaHoraria : zonaHorariaFallback,
  };
}

function aCentavos(monto: number): number {
  return Math.round(monto * 100);
}

function decimalACentavos(valor: { toString(): string } | number): number {
  return Math.round(Number(valor.toString()) * 100);
}
