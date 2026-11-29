/** Formato de moneda boliviana como en el prototipo: Bs 73,00 */
export function formatoBs(monto: number): string {
  const partes = monto.toFixed(2).split('.');
  const entero = partes[0] ?? '0';
  const dec = partes[1] ?? '00';
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Bs ${conMiles},${dec}`;
}

/** Cronómetro HH:MM:SS a partir de segundos transcurridos */
export function formatoCronometro(segundosTotales: number): string {
  const h = Math.floor(segundosTotales / 3600);
  const m = Math.floor((segundosTotales % 3600) / 60);
  const s = Math.floor(segundosTotales % 60);
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}