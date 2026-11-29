/**
 * Reglas puras de caja: conteo por denominación, resultado del arqueo y jornada operativa.
 * El servidor es quien decide con ellas; el navegador solo las usa para mostrar subtotales.
 */

export interface LineaValorConteo {
  /** Valor de la denominación en Bs (0.1 … 200) */
  valor: number;
  cantidad: number;
}

const aCentavos = (bs: number) => Math.round(bs * 100);

/** Subtotal de una denominación en Bs, sin errores de decimales. */
export function subtotalDenominacion(valor: number, cantidad: number): number {
  return (aCentavos(valor) * cantidad) / 100;
}

export function totalConteo(lineas: LineaValorConteo[]): number {
  return lineas.reduce((suma, l) => suma + aCentavos(l.valor) * l.cantidad, 0) / 100;
}

export type EstadoDiferencia = 'CUADRA' | 'SOBRANTE' | 'FALTANTE';

/** Diferencia = contado − esperado: positiva es sobrante, negativa es faltante. */
export function estadoDiferencia(diferencia: number): EstadoDiferencia {
  const centavos = aCentavos(diferencia);
  if (centavos === 0) return 'CUADRA';
  return centavos > 0 ? 'SOBRANTE' : 'FALTANTE';
}

/** Límite en Bs del permiso `caja.movimientos`. `null` = sin límite ("true", "SIN_LIMITE"). */
export function limiteMovimientoCaja(valor: string | undefined): number | null {
  if (valor === undefined || valor.trim() === '') return null;
  const limite = Number(valor);
  return Number.isFinite(limite) && limite >= 0 ? limite : null;
}

/**
 * Día contable (`AAAA-MM-DD`) al que pertenece un instante: antes de la hora de corte
 * todavía cuenta el día anterior (lo vendido a las 02:00 es de la noche que empezó ayer).
 */
export function fechaOperativa(instante: Date, zonaHoraria: string, minutosCorte: number): string {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaHoraria,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  const minutoDelDia = (valor('hour') % 24) * 60 + valor('minute');
  const dia = valor('day') - (minutoDelDia < minutosCorte ? 1 : 0);
  // Date.UTC resuelve solo el día 0 (último del mes anterior)
  return new Date(Date.UTC(valor('year'), valor('month') - 1, dia)).toISOString().slice(0, 10);
}
