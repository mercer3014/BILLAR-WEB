'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { PartidaEnCurso } from '@taco/shared';
import { leerTicReloj, sinTicReloj, suscribirTicReloj } from '@/hooks/reloj-tic-global';
import { instanteDeCalculo } from '@/utils/salon-vista';

/**
 * Hora del servidor con la que calcular el cobro de una partida. Se revisa cada segundo, pero solo
 * cambia (y vuelve a dibujar a quien la usa) cuando cambia el minuto cobrable. Sin partida no hay reloj.
 */
export function useAhoraServidor(partida: PartidaEnCurso | null, desfaseMs: number): Date {
  const leer = useCallback(
    () => (partida ? instanteDeCalculo(partida, leerTicReloj() + desfaseMs) : 0),
    [partida, desfaseMs],
  );
  const instante = useSyncExternalStore(partida ? suscribirTicReloj : sinTicReloj, leer, () => 0);
  return useMemo(() => new Date(instante), [instante]);
}
