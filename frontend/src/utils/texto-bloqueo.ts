import { BLOQUEO, type MetodoBloqueo } from '@taco/shared';

/**
 * Texto breve para la pantalla de ingreso, alineado con las constantes de bloqueo.
 * La contraseña nunca llega a bloqueo permanente (tope en el último nivel temporal);
 * el PIN, por ser de 4 dígitos, sí.
 */
export function textoPoliticaBloqueo(metodo: MetodoBloqueo = 'CONTRASENA'): string {
  const { INTENTOS_POR_NIVEL, MINUTOS_POR_NIVEL } = BLOQUEO;
  const m1 = MINUTOS_POR_NIVEL[1];
  const m2 = MINUTOS_POR_NIVEL[2];
  const m3 = MINUTOS_POR_NIVEL[3];
  const final = metodo === 'PIN' ? `${m2} min, ${m3} min y luego permanente` : `${m2} min y ${m3} min como máximo`;
  return `${INTENTOS_POR_NIVEL} intentos fallidos bloquean ${m1} min; cada nivel sube (${final}).`;
}
