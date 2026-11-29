/**
 * Franjas horarias de una tarifa vistas como tramos de la semana. Reglas puras que usan
 * igual el servidor (rechazar solapes) y el navegador (avisar antes de guardar).
 * Sigue el mismo criterio que `calcularCobroTiempo`: la hora de inicio está incluida y la de
 * fin excluida; si el fin no es mayor que el inicio, la franja termina al día siguiente
 * (inicio = fin son 24 horas) y `diasSemana` indica el día en que EMPIEZA.
 */

export interface FranjaHoraria {
  diasSemana: number[]; // 1 = lunes … 7 = domingo
  horaInicio: string; // "HH:mm"
  horaFin: string;
}

const MINUTOS_DIA = 24 * 60;
const MINUTOS_SEMANA = 7 * MINUTOS_DIA;

type Tramo = [desde: number, hasta: number];

/** "HH:mm" → minutos desde medianoche. */
export function minutosDeHora(hora: string): number {
  const [horas = 0, minutos = 0] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

export function franjaCruzaMedianoche(franja: FranjaHoraria): boolean {
  return minutosDeHora(franja.horaFin) <= minutosDeHora(franja.horaInicio);
}

/** Tramos en minutos desde el lunes a las 00:00. Lo del domingo que pasa de medianoche vuelve al lunes. */
function tramosDeFranja(franja: FranjaHoraria): Tramo[] {
  const inicio = minutosDeHora(franja.horaInicio);
  const duracion = minutosDeHora(franja.horaFin) - inicio + (franjaCruzaMedianoche(franja) ? MINUTOS_DIA : 0);

  return franja.diasSemana.flatMap((dia): Tramo[] => {
    const desde = (dia - 1) * MINUTOS_DIA + inicio;
    const hasta = desde + duracion;
    return hasta <= MINUTOS_SEMANA
      ? [[desde, hasta]]
      : [
          [desde, MINUTOS_SEMANA],
          [0, hasta - MINUTOS_SEMANA],
        ];
  });
}

/** Posiciones de las dos primeras franjas que comparten algún minuto de la semana, o null. */
export function franjasSolapadas(franjas: FranjaHoraria[]): [number, number] | null {
  const tramos = franjas.map(tramosDeFranja);
  for (let i = 0; i < tramos.length; i++) {
    for (let j = i + 1; j < tramos.length; j++) {
      const chocan = tramos[i]!.some(([a, b]) => tramos[j]!.some(([c, d]) => a < d && c < b));
      if (chocan) return [i, j];
    }
  }
  return null;
}

/** Minutos de la semana que ninguna franja cubre (esas horas se cobran al precio más alto). */
export function minutosSinFranja(franjas: FranjaHoraria[]): number {
  const tramos = franjas.flatMap(tramosDeFranja).sort((a, b) => a[0] - b[0]);
  let cubiertos = 0;
  let cursor = 0;
  for (const [desde, hasta] of tramos) {
    if (hasta > cursor) {
      cubiertos += hasta - Math.max(desde, cursor);
      cursor = hasta;
    }
  }
  return MINUTOS_SEMANA - cubiertos;
}
