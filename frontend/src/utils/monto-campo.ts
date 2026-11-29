/** Muestra un monto como 1.234,50 (bolivianos, sin prefijo). */
export function mostrarMontoCampo(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return '';
  const partes = valor.toFixed(2).split('.');
  const entero = partes[0] ?? '0';
  const dec = partes[1] ?? '00';
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${conMiles},${dec}`;
}

/** Texto que se edita: sin separador de miles y sin ",00", para poder seguir tecleando. */
export function textoEdicionMonto(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return '';
  return valor.toFixed(2).replace(/\.00$/, '').replace('.', ',');
}

/** Interpreta lo tecleado en el campo monto (coma o punto decimal) como número o null si vacío. */
export function parsearMontoCampo(texto: string): number | null {
  const limpio = texto.trim();
  if (!limpio) return null;
  // Con coma, el punto es separador de miles; solo con punto, es el decimal que deja `filtrarCampo`.
  const normal = limpio.includes(',') ? limpio.replace(/\./g, '').replace(',', '.') : limpio;
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

/**
 * Quita los separadores de miles de un texto pegado ("Bs 1.234,50" → "1234,50").
 * Sin esto, el filtro del campo toma el primer separador como decimal y 1.234,50 queda en 1,23.
 */
export function limpiarMontoPegado(texto: string): string {
  // Primero la moneda, para que el punto de "Bs." no cuente como decimal.
  const limpio = texto.replace(/bs\.?/gi, '').replace(/[^0-9.,]/g, '');
  // Puntos seguidos de grupos de tres cifras ("1.234", "1.234.567"): son miles.
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(limpio)) return limpio.replace(/\./g, '');
  // Con los dos signos, el último es el decimal y el otro separa miles.
  if (limpio.includes('.') && limpio.includes(',')) {
    const miles = limpio.lastIndexOf(',') > limpio.lastIndexOf('.') ? '.' : ',';
    return limpio.split(miles).join('');
  }
  return limpio;
}
