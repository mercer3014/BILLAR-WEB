const CLAVE_SILENCIO = 'taco:barra-silencio';

export function barraSilenciada(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(CLAVE_SILENCIO) === '1';
}

export function fijarSilencioBarra(silencio: boolean): void {
  if (typeof localStorage === 'undefined') return;
  if (silencio) localStorage.setItem(CLAVE_SILENCIO, '1');
  else localStorage.removeItem(CLAVE_SILENCIO);
}

/** Pitido breve con Web Audio (sin archivos externos). */
export function avisarNuevoPedidoBarra(): void {
  if (barraSilenciada() || typeof window === 'undefined') return;
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gan = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gan.gain.value = 0.08;
    osc.connect(gan);
    gan.connect(ctx.destination);
    osc.start();
    gan.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    osc.stop(ctx.currentTime + 0.2);
    void ctx.close();
  } catch {
    /* Sin audio disponible */
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(80);
  }
}