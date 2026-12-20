import type { ClaseAjuste, FichaProducto, TipoMovimientoInventarioApi, TipoProductoApi } from '@taco/shared';

export const CLASE_SELECT =
  'min-h-[var(--control-h)] w-full min-w-0 max-w-full rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-3 text-[var(--txt)]';

export const ETIQUETA_TIPO: Record<TipoProductoApi, string> = {
  SIMPLE: 'Simple',
  COMBO: 'Combo',
  PREPARADO: 'Preparado',
  SERVICIO: 'Servicio',
};

export const ETIQUETA_AJUSTE: Record<ClaseAjuste, string> = {
  MERMA: 'Merma',
  ROTURA: 'Rotura',
  CONSUMO_INTERNO: 'Consumo interno',
  ENTRADA: 'Entrada',
  SALIDA: 'Salida',
};

export const ETIQUETA_MOVIMIENTO: Record<TipoMovimientoInventarioApi, string> = {
  COMPRA: 'Compra',
  VENTA: 'Venta',
  ANULACION_VENTA: 'Anulación de venta',
  ANULACION_COMPRA: 'Anulación de compra',
  AJUSTE_ENTRADA: 'Ajuste de entrada',
  AJUSTE_SALIDA: 'Ajuste de salida',
  MERMA: 'Merma',
  CONTEO: 'Conteo',
  CONSUMO_INTERNO: 'Consumo interno',
};

export function formatoStock(valor: number): string {
  if (Number.isInteger(valor)) return String(valor);
  return valor.toLocaleString('es-BO', { maximumFractionDigits: 3 });
}

export function mensajeDe(err: unknown): string {
  return err instanceof Error ? err.message : 'Intenta de nuevo.';
}

export function esCompuesto(tipo: TipoProductoApi): boolean {
  return tipo === 'COMBO' || tipo === 'PREPARADO';
}

/** Sin mayúsculas ni tildes: «pacena» encuentra «Paceña». */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function coincideProducto(producto: FichaProducto, busqueda: string, categoriaId = ''): boolean {
  if (categoriaId && producto.categoria.id !== categoriaId) return false;
  const q = normalizar(busqueda.trim());
  if (!q) return true;
  return (
    normalizar(producto.nombre).includes(q) ||
    normalizar(producto.codigo).includes(q) ||
    normalizar(producto.codigoBarras ?? '').includes(q)
  );
}

export function erroresZod(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const issue of issues) {
    const campo = issue.path.length > 0 ? String(issue.path[0]) : '_';
    if (!salida[campo]) salida[campo] = issue.message;
  }
  return salida;
}
