'use client';

import { useQuery } from '@tanstack/react-query';
import { REFRESCO_ALERTAS_MS } from '@taco/shared';
import { obtenerPanel } from '@/services/panel.service';

export function usePanel(sucursalId: string | 'todas' | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['panel', sucursalId ?? 'sesion'],
    queryFn: () => obtenerPanel(sucursalId),
    enabled,
    refetchInterval: REFRESCO_ALERTAS_MS,
    staleTime: 15_000,
  });
}
