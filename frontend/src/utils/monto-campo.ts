/** Muestra un monto como 1.234,50 (bolivianos, sin prefijo). */
export function mostrarMontoCampo(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return '';
  const partes = valor.toFixed(2).split('.');
  const entero = partes[0] ?? '0';
  const dec = partes[1] ?? '00';
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${conMiles},${dec}`;
}

/** Interpreta lo tecleado en el campo monto (coma o punto decimal) como número o null si vacío. */
export function parsearMontoCampo(texto: string): number | null {
  const limpio = texto.trim();
  if (!limpio) return null;
  const normal = limpio.replace(/\./g, '').replace(',', '.');
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}