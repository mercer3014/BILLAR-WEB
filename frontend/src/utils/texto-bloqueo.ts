import { BLOQUEO } from '@taco/shared';

/** Texto breve para la pantalla de ingreso, alineado con las constantes de bloqueo. */
export function textoPoliticaBloqueo(): string {
  const { INTENTOS_POR_NIVEL, MINUTOS_POR_NIVEL } = BLOQUEO;
  const m1 = MINUTOS_POR_NIVEL[1];
  const m2 = MINUTOS_POR_NIVEL[2];
  const m3 = MINUTOS_POR_NIVEL[3];
  return `${INTENTOS_POR_NIVEL} intentos fallidos bloquean ${m1} min; cada nivel sube (${m2} min, ${m3} min y luego permanente).`;
}