/**
 * Identifica un intento de cobro para que reenviarlo no cobre dos veces.
 * `crypto.randomUUID` solo existe en contextos seguros: en una tablet que entra por
 * http://192.168.x.x no está, pero `getRandomValues` sí.
 */
export function nuevaClaveIdempotencia(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
