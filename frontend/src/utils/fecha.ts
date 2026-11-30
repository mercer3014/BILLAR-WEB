/**
 * Formato de fechas y horas SIEMPRE en la zona horaria del local (no la del dispositivo):
 * una tablet mal configurada no debe mostrar horas equivocadas.
 */
export const ZONA_LOCAL = 'America/La_Paz';

export function formatoHora(fecha: Date | string, zona: string = ZONA_LOCAL): string {
  // hourCycle y no hour12:false, que escribe la medianoche como "24:05"
  return new Date(fecha).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona });
}

/** Con el año, para lo que se imprime: 28/11/2026, 14:05 */
export function formatoFechaHora(fecha: Date | string, zona: string = ZONA_LOCAL): string {
  return new Date(fecha).toLocaleString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: zona,
  });
}

/** «hace 25 min», «hace 2 h» — para antigüedad de cuentas abiertas. */
export function tiempoRelativo(iso: string, ahora: Date = new Date()): string {
  const ms = ahora.getTime() - new Date(iso).getTime();
  if (ms < 60_000) return 'hace un momento';
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `hace ${h} h`;
  return formatoFechaHoraCorta(iso);
}

export function formatoFechaHoraCorta(fecha: Date | string, zona: string = ZONA_LOCAL): string {
  return new Date(fecha).toLocaleString('es-BO', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: zona,
  });
}

/** Fecha actual AAAA-MM-DD en la zona horaria del local (para `<input type="date">`). */
export function fechaHoyLocal(zona: string = ZONA_LOCAL, ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(ahora);
  const v = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? '00';
  return `${v('year')}-${v('month')}-${v('day')}`;
}

/** Suma o resta días calendario sobre una fecha AAAA-MM-DD. */
export function desplazarFechaIso(fecha: string, dias: number): string {
  const [y = 2026, m = 1, d = 1] = fecha.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  const anio = dt.getUTCFullYear();
  const mes = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(dt.getUTCDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Extrae fecha AAAA-MM-DD y hora HH:MM en la zona local a partir de un ISO. */
export function fechaYHoraLocales(iso: string, zona: string = ZONA_LOCAL): { fecha: string; hora: string } {
  const dt = new Date(iso);
  return { fecha: fechaHoyLocal(zona, dt), hora: formatoHora(dt, zona) };
}

/** Construye ISO con desplazamiento de Bolivia (-04:00) desde fecha AAAA-MM-DD y hora HH:MM. */
export function isoLocalBolivia(fecha: string, hora: string): string {
  return `${fecha}T${hora}:00-04:00`;
}

export function formatoFechaLarga(fecha: string): string {
  const [y = 2026, m = 1, d = 1] = fecha.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString('es-BO', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
