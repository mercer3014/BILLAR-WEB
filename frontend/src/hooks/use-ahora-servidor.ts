'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { PartidaEnCurso } from '@taco/shared';
import { instanteDeCalculo } from '@/utils/salon-vista';

// Un solo temporizador para todas las tarjetas; existe mientras alguna lo escuche.
const oyentes = new Set<() => void>();
let temporizador: number | undefined;

function suscribirReloj(oyente: () => void): () => void {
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

const sinReloj = () => () => {};

/**
 * Hora del servidor con la que calcular el cobro de una partida. Se revisa cada segundo, pero solo
 * cambia (y vuelve a dibujar a quien la usa) cuando cambia el minuto cobrable. Sin partida no hay reloj.
 */
export function useAhoraServidor(partida: PartidaEnCurso | null, desfaseMs: number): Date {
  const leer = useCallback(
    () => (partida ? instanteDeCalculo(partida, Date.now() + desfaseMs) : 0),
    [partida, desfaseMs],
  );
  const instante = useSyncExternalStore(partida ? suscribirReloj : sinReloj, leer, () => 0);
  return useMemo(() => new Date(instante), [instante]);
}
