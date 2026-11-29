'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { sinTicReloj, suscribirTicReloj } from '@/hooks/reloj-tic-global';

/** Hora real del servidor (con desfase), actualizada cada segundo. Solo para mostrar; el cobro sigue usando useAhoraServidor. */
export function useRelojVivo(desfaseMs: number, activo = true): number {
  const leer = useCallback(() => Date.now() + desfaseMs, [desfaseMs]);
  return useSyncExternalStore(activo ? suscribirTicReloj : sinTicReloj, leer, () => 0);
}

export function useFechaViva(desfaseMs: number, activo = true): Date {
  const ms = useRelojVivo(desfaseMs, activo);
  return useMemo(() => new Date(ms), [ms]);
}