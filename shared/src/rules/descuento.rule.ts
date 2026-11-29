/**
 * Descuentos. Funciones puras: el navegador las usa para mostrar el resultado antes de enviar
 * y el servidor para decidir. El servidor siempre vuelve a calcular.
 */

export type TipoDescuentoApi = 'PORCENTAJE' | 'MONTO';

const aCentavos = (bs: number) => Math.round(bs * 100);

/**
 * Límite en % del permiso `cuentas.descuento`. `null` = sin límite ("true", "SIN_LIMITE").
 * Un valor que no se entiende no autoriza nada (0 %).
 */
export function limiteDescuento(valor: string | undefined): number | null {
  const texto = (valor ?? '').trim();
  if (texto === 'true' || texto === 'SIN_LIMITE') return null;
  const limite = texto === '' ? Number.NaN : Number(texto);
  return Number.isFinite(limite) && limite > 0 ? Math.min(limite, 100) : 0;
}

/** Importe en Bs de un descuento sobre `base`, redondeado al centavo. */
export function montoDescuento(base: number, tipo: TipoDescuentoApi, valor: number): number {
  if (tipo === 'MONTO') return aCentavos(valor) / 100;
  return Math.round((aCentavos(base) * valor) / 100) / 100;
}

/** Máximo descuento en Bs que permite un límite en % sobre un importe sin descuentos. */
export function topeDescuento(bruto: number, limite: number | null): number {
  return limite === null ? bruto : montoDescuento(bruto, 'PORCENTAJE', limite);
}
