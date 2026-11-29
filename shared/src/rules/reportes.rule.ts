/**
 * Reglas puras de reportes: rangos de fechas, mapa de calor y exportación CSV.
 */

import type { VentaMetodo } from '../schemas/caja.schema.js';
import type { PresetRangoReporte } from '../schemas/reportes.schema.js';

const YYYY_MM_DD = /^\d{4}-\d{2}-\d{2}$/;

export function esFechaReporte(valor: string): boolean {
  if (!YYYY_MM_DD.test(valor)) return false;
  const d = new Date(`${valor}T12:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}

/** Suma de pagos vigentes (confirmado + pendiente por método). */
export function totalVentasConfirmado(ventas: VentaMetodo[]): number {
  return ventas.reduce((s, v) => s + v.confirmado.total, 0);
}

export function totalVentasPendiente(ventas: VentaMetodo[]): number {
  return ventas.reduce((s, v) => s + v.pendiente.total, 0);
}

export function totalVentasBruto(ventas: VentaMetodo[]): number {
  return totalVentasConfirmado(ventas) + totalVentasPendiente(ventas);
}

/** Día contable AAAA-MM-DD ± n días sin zona horaria del equipo. */
function sumarDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T12:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

/** Primer día del mes calendario de `fecha`. */
function inicioMes(fecha: string): string {
  const [a, m] = fecha.split('-');
  return `${a}-${m}-01`;
}

/**
 * Convierte un preset de la pantalla en `desde`/`hasta`.
 * `hoyOperativo` es el día contable actual (misma lógica que la jornada).
 */
export function rangoDesdePreset(
  preset: PresetRangoReporte,
  hoyOperativo: string,
  personalizado?: { desde: string; hasta: string },
): { desde: string; hasta: string } {
  switch (preset) {
    case 'hoy':
      return { desde: hoyOperativo, hasta: hoyOperativo };
    case 'ayer': {
      const ayer = sumarDias(hoyOperativo, -1);
      return { desde: ayer, hasta: ayer };
    }
    case '7dias':
      return { desde: sumarDias(hoyOperativo, -6), hasta: hoyOperativo };
    case 'mes':
      return { desde: inicioMes(hoyOperativo), hasta: hoyOperativo };
    case 'personalizado':
      return personalizado ?? { desde: hoyOperativo, hasta: hoyOperativo };
    default:
      return { desde: hoyOperativo, hasta: hoyOperativo };
  }
}

const BOM = '\uFEFF';

/** Un número (también negativo, con coma o punto decimal) se exporta tal cual. */
const ES_NUMERO = /^-?\d+([.,]\d+)?$/;

/**
 * Escapa una celda para CSV. Si un texto empieza como fórmula (=, +, -, @, tab o retorno),
 * se le antepone un apóstrofo para que Excel o LibreOffice no lo ejecuten (OWASP CSV injection).
 */
export function escaparCelda(valor: string): string {
  let v = valor;
  if (/^[=+\-@\t\r]/.test(v) && !ES_NUMERO.test(v)) v = `'${v}`;
  if (/[;"\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

/** CSV para Excel en español: UTF-8 con BOM y separador punto y coma. */
export function generarCsv(filas: readonly (readonly string[])[]): string {
  const cuerpo = filas.map((fila) => fila.map((c) => escaparCelda(c)).join(';')).join('\r\n');
  return BOM + cuerpo;
}

/** Celda de monto en CSV (coma decimal). */
export function celdaMontoCsv(monto: number): string {
  return monto.toFixed(2).replace('.', ',');
}

export type CeldaHeatmap = { diaSemana: number; hora: number; minutos: number };

/** Matriz 7×24 vacía (domingo = 0). */
export function matrizHeatmapVacia(): number[][] {
  return Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
}

const nombresDia = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

function partesLocales(fecha: Date, zonaHoraria: string) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaHoraria,
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(fecha);
  const texto = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? '0';
  const clave = texto('weekday').slice(0, 3).toLowerCase() as (typeof nombresDia)[number];
  const diaSemana = Math.max(0, nombresDia.indexOf(clave));
  const hora = Number(texto('hour')) % 24;
  const minuto = Number(texto('minute'));
  return { diaSemana, hora, minuto };
}

/**
 * Reparte los minutos jugados en las celdas del mapa de calor según la zona horaria de la sucursal.
 */
export function acumularSesionHeatmap(
  matriz: number[][],
  inicio: Date,
  termina: Date,
  zonaHoraria: string,
): void {
  let cursor = inicio.getTime();
  const fin = termina.getTime();
  if (fin <= cursor) return;

  while (cursor < fin) {
    const instante = new Date(cursor);
    const { diaSemana, hora, minuto } = partesLocales(instante, zonaHoraria);
    const inicioHora = cursor - minuto * 60_000;
    const finHora = inicioHora + 3_600_000;
    const hasta = Math.min(fin, finHora);
    const minutos = (hasta - cursor) / 60_000;
    matriz[diaSemana]![hora]! += minutos;
    cursor = hasta;
  }
}