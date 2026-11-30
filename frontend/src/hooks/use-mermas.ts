'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { CLAVE_TURNO_CAJA } from '@/hooks/use-caja';
import { CLAVE_PRODUCTOS } from '@/hooks/use-cuenta';
import { CLAVE_INVENTARIO } from '@/hooks/use-inventario';
import { obtenerMermas, obtenerProductosMerma } from '@/services/mermas.service';

export const CLAVE_MERMAS = ['mermas'] as const;

export function useProductosMerma(enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_MERMAS, 'productos'],
    queryFn: obtenerProductosMerma,
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useMermasTurno(turnoId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_MERMAS, 'turno', turnoId ?? ''],
    queryFn: () => obtenerMermas({ turnoId }),
    enabled: enabled && Boolean(turnoId),
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/** Tras registrar una merma: actualiza stock, turno de caja, lista de mermas y reportes. */
export function useInvalidarMermas(): () => void {
  const cliente = useQueryClient();
  return useCallback(() => {
    void cliente.invalidateQueries({ queryKey: CLAVE_MERMAS });
    void cliente.invalidateQueries({ queryKey: CLAVE_TURNO_CAJA });
    void cliente.invalidateQueries({ queryKey: CLAVE_INVENTARIO });
    void cliente.invalidateQueries({ queryKey: CLAVE_PRODUCTOS });
    void cliente.invalidateQueries({ queryKey: ['reportes'] });
  }, [cliente]);
}
