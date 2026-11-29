/**
 * Formato de fechas y horas SIEMPRE en la zona horaria del local (no la del dispositivo):
 * una tablet mal configurada no debe mostrar horas equivocadas.
 */
export const ZONA_LOCAL = 'America/La_Paz';

export function formatoHora(fecha: Date | string, zona: string = ZONA_LOCAL): string {
  // hourCycle y no hour12:false, que escribe la medianoche como "24:05"
  return new Date(fecha).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona });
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
