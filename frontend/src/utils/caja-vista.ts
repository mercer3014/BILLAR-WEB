import {
  totalConteo,
  type ClaseMovimientoCaja,
  type DenominacionCaja,
  type EstadoDiferencia,
  type LineaConteo,
} from '@taco/shared';
import { formatoBs } from '@/utils/formato';

/** Cantidades tecleadas por denominación (texto: un campo vacío es cero). */
export type CantidadesConteo = Record<string, string>;

export function totalDeCantidades(denominaciones: DenominacionCaja[], cantidades: CantidadesConteo): number {
  return totalConteo(denominaciones.map((d) => ({ valor: d.valor, cantidad: Number(cantidades[d.id] || 0) })));
}

/** Lo que viaja al servidor: solo cantidades; los totales los calcula él. */
export function lineasDeConteo(denominaciones: DenominacionCaja[], cantidades: CantidadesConteo): LineaConteo[] {
  return denominaciones
    .map((d) => ({ denominacionId: d.id, cantidad: Number(cantidades[d.id] || 0) }))
    .filter((l) => l.cantidad > 0);
}

export const NOMBRE_CLASE: Record<ClaseMovimientoCaja, string> = {
  SANGRIA: 'A caja fuerte',
  INGRESO: 'Efectivo agregado',
  EGRESO: 'Gasto o pago',
};

export const ESTADO_ARQUEO: Record<EstadoDiferencia, { texto: string; color: string }> = {
  CUADRA: { texto: 'Cuadra', color: 'var(--libre)' },
  SOBRANTE: { texto: 'Sobrante', color: 'var(--pausada)' },
  FALTANTE: { texto: 'Faltante', color: 'var(--ocupada)' },
};

/** «+ Bs 20,00» / «− Bs 20,00»; el cero va sin signo. */
export function formatoConSigno(monto: number): string {
  if (Math.round(monto * 100) === 0) return formatoBs(0);
  return `${monto > 0 ? '+' : '−'} ${formatoBs(Math.abs(monto))}`;
}

/** «2026-11-28» → «28/11/2026», sin pasar por la zona horaria del equipo. */
export function formatoDia(fecha: string): string {
  const [a, m, d] = fecha.split('-');
  return `${d}/${m}/${a}`;
}
