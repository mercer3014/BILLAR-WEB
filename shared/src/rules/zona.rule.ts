/** Conversión entre la hora del local y un instante real, sin depender del reloj del dispositivo. */

/** Cuánto adelanta la zona respecto de UTC en ese instante, en milisegundos (La Paz: −4 h). */
function desfaseMs(instante: number, zonaHoraria: string): number {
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
  const comoUtc = Date.UTC(valor('year'), valor('month') - 1, valor('day'), valor('hour') % 24, valor('minute'));
  return comoUtc - Math.floor(instante / 60_000) * 60_000;
}

/**
 * Instante en que el reloj del local marca ese día (`AAAA-MM-DD`) y esos minutos desde medianoche.
 * `minutos` puede pasar de 1440: cae en los días siguientes.
 */
export function instanteEnZona(fecha: string, minutos: number, zonaHoraria: string): Date {
  const [anio = 1970, mes = 1, dia = 1] = fecha.split('-').map(Number);
  const supuesto = Date.UTC(anio, mes - 1, dia, 0, minutos);
  return new Date(supuesto - desfaseMs(supuesto, zonaHoraria));
}
