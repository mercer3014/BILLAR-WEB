/**
 * Bloqueo progresivo del ingreso (contraseña o PIN).
 * Misma idea que en SIFT/CONTROL EMPRESA: cada 5 intentos fallidos sube un nivel.
 * Nivel 1: 5 min · Nivel 2: 15 min · Nivel 3: 60 min · Nivel 4: permanente (lo desbloquea un administrador).
 */
export const BLOQUEO = {
  INTENTOS_POR_NIVEL: 5,
  MINUTOS_POR_NIVEL: { 1: 5, 2: 15, 3: 60 } as Record<number, number>,
  NIVEL_PERMANENTE: 4,
} as const;

export interface EstadoBloqueo {
  intentosFallidos: number;
  nivelBloqueo: number;
  bloqueadoHasta: Date | null;
  bloqueoPermanente: boolean;
}

export interface ResultadoVerificacionBloqueo {
  bloqueado: boolean;
  permanente: boolean;
  segundosRestantes: number;
}

export function verificarBloqueo(estado: EstadoBloqueo, ahora: Date = new Date()): ResultadoVerificacionBloqueo {
  if (estado.bloqueoPermanente) {
    return { bloqueado: true, permanente: true, segundosRestantes: -1 };
  }
  if (estado.bloqueadoHasta && estado.bloqueadoHasta.getTime() > ahora.getTime()) {
    return {
      bloqueado: true,
      permanente: false,
      segundosRestantes: Math.ceil((estado.bloqueadoHasta.getTime() - ahora.getTime()) / 1000),
    };
  }
  return { bloqueado: false, permanente: false, segundosRestantes: 0 };
}

/** Devuelve el nuevo estado tras un intento fallido. */
export function registrarIntentoFallido(estado: EstadoBloqueo, ahora: Date = new Date()): EstadoBloqueo {
  const intentos = estado.intentosFallidos + 1;
  if (intentos < BLOQUEO.INTENTOS_POR_NIVEL) {
    return { ...estado, intentosFallidos: intentos };
  }
  const nivel = Math.min(estado.nivelBloqueo + 1, BLOQUEO.NIVEL_PERMANENTE);
  if (nivel >= BLOQUEO.NIVEL_PERMANENTE) {
    return { intentosFallidos: 0, nivelBloqueo: nivel, bloqueadoHasta: null, bloqueoPermanente: true };
  }
  const minutos = BLOQUEO.MINUTOS_POR_NIVEL[nivel] ?? 60;
  return {
    intentosFallidos: 0,
    nivelBloqueo: nivel,
    bloqueadoHasta: new Date(ahora.getTime() + minutos * 60_000),
    bloqueoPermanente: false,
  };
}

/**
 * Ingreso correcto: limpia intentos y baja el nivel a 0 (como en SIFT).
 * Solo quien conoce la clave puede reiniciarlo; así un usuario legítimo no termina
 * en bloqueo permanente por fallos acumulados a lo largo de meses.
 * El bloqueo permanente no se toca: solo lo libera un administrador.
 */
export function registrarIngresoCorrecto(estado: EstadoBloqueo): EstadoBloqueo {
  return { ...estado, intentosFallidos: 0, nivelBloqueo: 0, bloqueadoHasta: null };
}

export function textoTiempoRestante(segundos: number): string {
  if (segundos < 0) return 'de forma permanente';
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  if (min === 0) return `${seg} s`;
  if (seg === 0) return `${min} min`;
  return `${min} min ${seg} s`;
}
