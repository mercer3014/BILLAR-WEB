'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { CLAVE_COBROS } from '@/hooks/use-cuenta';
import { CLAVE_SALON } from '@/hooks/use-resumen-salon';
import { obtenerDenominaciones, obtenerMotivosCaja, obtenerTurnoActual } from '@/services/caja.service';

export const CLAVE_TURNO_CAJA = ['caja', 'turno-actual'] as const;

export function useTurnoCaja({ enabled = true, refetchInterval = false as number | false } = {}) {
  return useQuery({
    queryKey: CLAVE_TURNO_CAJA,
    queryFn: obtenerTurnoActual,
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval,
  });
}

export function useDenominaciones(enabled = true) {
  return useQuery({
    queryKey: ['caja', 'denominaciones'],
    queryFn: obtenerDenominaciones,
    enabled,
    staleTime: 10 * 60_000,
  });
}

export function useMotivosCaja(enabled = true) {
  return useQuery({ queryKey: ['caja', 'motivos'], queryFn: obtenerMotivosCaja, enabled });
}

/** Tras abrir, mover o cerrar: el turno de la pantalla y el que muestran las barras. */
export function useInvalidarCaja(): () => void {
  const cliente = useQueryClient();
  return useCallback(() => {
    void cliente.invalidateQueries({ queryKey: CLAVE_TURNO_CAJA });
    void cliente.invalidateQueries({ queryKey: ['mermas'] });
    void cliente.invalidateQueries({ queryKey: CLAVE_SALON });
    void cliente.invalidateQueries({ queryKey: CLAVE_COBROS });
  }, [cliente]);
}
