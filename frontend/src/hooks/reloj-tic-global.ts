/** Un solo temporizador de 1 Hz para todo el salón y el detalle de mesa. */

const oyentes = new Set<() => void>();
let temporizador: number | undefined;

export function suscribirTicReloj(oyente: () => void): () => void {
  oyentes.add(oyente);
  temporizador ??= window.setInterval(() => oyentes.forEach((avisar) => avisar()), 1000);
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