import { diaCalendarioEnZona } from './exportar.rule.js';
import { instanteEnZona } from './zona.rule.js';
import type {
  DireccionVariacion,
  ItemEnVentana,
  PagoEnVentana,
  ResumenHoyPanel,
} from '../schemas/panel.schema.js';

export interface VentanasMismaHora {
  inicioHoy: Date;
  finHoy: Date;
  inicioAyer: Date;
  finAyer: Date;
}

export interface ResumenVentasHora extends ResumenHoyPanel {
  porSucursal: { sucursalId: string; ventasHoy: number }[];
}

function sumarDia(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T12:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

/** Segundos desde la medianoche del reloj local, para clavar "la misma hora" con segundos. */
function segundosDesdeMedianoche(fecha: Date, zonaHoraria: string): number {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaHoraria,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(fecha);
  const numero = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  return (numero('hour') % 24) * 3600 + numero('minute') * 60 + numero('second');
}

/**
 * Hoy: desde la medianoche local hasta `ahora`.
 * Ayer: el mismo tramo del día anterior, cortado a la misma hora del reloj (La Paz no cambia de horario).
 */
export function ventanasMismaHora(ahora: Date, zonaHoraria: string): VentanasMismaHora {
  const dia = diaCalendarioEnZona(ahora, zonaHoraria);
  const ayer = sumarDia(dia, -1);
  const inicioHoy = instanteEnZona(dia, 0, zonaHoraria);
  const inicioAyer = instanteEnZona(ayer, 0, zonaHoraria);
  const finAyer = new Date(inicioAyer.getTime() + segundosDesdeMedianoche(ahora, zonaHoraria) * 1000);
  return { inicioHoy, finHoy: ahora, inicioAyer, finAyer };
}

export function redondearBs(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function ocupacionPct(enUso: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((enUso / total) * 100);
}

function enVentana(fechaIso: string, inicio: Date, fin: Date): boolean {
  const t = Date.parse(fechaIso);
  return !Number.isNaN(t) && t >= inicio.getTime() && t <= fin.getTime();
}

function variacion(hoy: number, ayer: number): { variacionPct: number | null; direccion: DireccionVariacion } {
  if (hoy === ayer) return { variacionPct: 0, direccion: 'igual' };
  if (ayer === 0) return { variacionPct: null, direccion: hoy > ayer ? 'sube' : 'baja' };
  const pct = Math.round(((hoy - ayer) / ayer) * 1000) / 10;
  return { variacionPct: pct, direccion: hoy > ayer ? 'sube' : 'baja' };
}

function sumarConfirmados(
  pagos: readonly PagoEnVentana[],
  inicio: Date,
  fin: Date,
): { total: number; cuentas: Set<string>; porCuenta: Map<string, number> } {
  const porCuenta = new Map<string, number>();
  let total = 0;
  for (const p of pagos) {
    if (p.estado !== 'CONFIRMADO') continue;
    if (!enVentana(p.fecha, inicio, fin)) continue;
    total += p.monto;
    porCuenta.set(p.cuentaId, (porCuenta.get(p.cuentaId) ?? 0) + p.monto);
  }
  return { total: redondearBs(total), cuentas: new Set(porCuenta.keys()), porCuenta };
}

/**
 * Ventas cobradas (pagos confirmados) de hoy frente a ayer cortado a la misma hora.
 * El ticket es el promedio por cuenta cobrada hoy. Tiempo y consumo salen de los ítems
 * de esas cuentas, en proporción a lo cobrado hoy de cada una. Lo pendiente no entra.
 */
export function resumirVentasMismaHora(
  pagos: readonly PagoEnVentana[],
  items: readonly ItemEnVentana[],
  ahora: Date,
  zonaHoraria: string,
): ResumenVentasHora {
  const { inicioHoy, finHoy, inicioAyer, finAyer } = ventanasMismaHora(ahora, zonaHoraria);
  const hoy = sumarConfirmados(pagos, inicioHoy, finHoy);
  const ayer = sumarConfirmados(pagos, inicioAyer, finAyer);

  // Tiempo y consumo en proporción a lo cobrado hoy de cada cuenta: un abono parcial o una
  // cuenta fiada no cuenta entera, y los descuentos se reparten entre tiempo y consumo.
  const brutoPorCuenta = new Map<string, number>();
  for (const item of items) {
    if (!hoy.porCuenta.has(item.cuentaId)) continue;
    brutoPorCuenta.set(item.cuentaId, (brutoPorCuenta.get(item.cuentaId) ?? 0) + item.subtotal);
  }
  let tiempo = 0;
  let consumo = 0;
  for (const item of items) {
    const cobrado = hoy.porCuenta.get(item.cuentaId);
    const bruto = brutoPorCuenta.get(item.cuentaId) ?? 0;
    if (cobrado === undefined || bruto <= 0) continue;
    const parte = item.subtotal * Math.min(1, cobrado / bruto);
    if (item.tipo === 'TIEMPO') tiempo += parte;
    else consumo += parte;
  }

  const porSucursal = new Map<string, number>();
  for (const p of pagos) {
    if (p.estado !== 'CONFIRMADO' || !enVentana(p.fecha, inicioHoy, finHoy)) continue;
    porSucursal.set(p.sucursalId, (porSucursal.get(p.sucursalId) ?? 0) + p.monto);
  }

  const cambio = variacion(hoy.total, ayer.total);
  return {
    ventasHoy: hoy.total,
    ventasAyerMismaHora: ayer.total,
    variacionPct: cambio.variacionPct,
    direccion: cambio.direccion,
    ticketPromedio: hoy.cuentas.size === 0 ? 0 : redondearBs(hoy.total / hoy.cuentas.size),
    tiempo: redondearBs(tiempo),
    consumo: redondearBs(consumo),
    porSucursal: [...porSucursal.entries()].map(([sucursalId, ventasHoy]) => ({
      sucursalId,
      ventasHoy: redondearBs(ventasHoy),
    })),
  };
}
