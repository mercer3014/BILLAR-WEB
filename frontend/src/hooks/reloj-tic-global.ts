/**
 * Un solo temporizador de 1 Hz para todo el salón y el detalle de mesa.
 *
 * Guarda la hora del último tic: `useSyncExternalStore` exige que la lectura devuelva el mismo
 * valor mientras no haya aviso (leer `Date.now()` directo da un bucle infinito de renders).
 */

const oyentes = new Set<() => void>();
let temporizador: number | undefined;
let ultimoTic = 0;

/** Hora (ms) del último tic; estable entre tics. */
export function leerTicReloj(): number {
  if (ultimoTic === 0) ultimoTic = Date.now();
  return ultimoTic;
}

export function suscribirTicReloj(oyente: () => void): () => void {
  oyentes.add(oyente);
  if (temporizador === undefined) {
    ultimoTic = Date.now();
    temporizador = window.setInterval(() => {
      ultimoTic = Date.now();
      oyentes.forEach((avisar) => avisar());
    }, 1000);
  }
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) {
      window.clearInterval(temporizador);
      temporizador = undefined;
    }
  };
}

export function sinTicReloj(): () => void {
  return () => {};
}
