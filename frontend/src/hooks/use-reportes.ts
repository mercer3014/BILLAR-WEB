'use client';

import { useQuery } from '@tanstack/react-query';
import type { FiltroReportes } from '@taco/shared';
import { obtenerResumenReportes } from '@/services/reportes.service';

export function useResumenReportes(filtro: FiltroReportes, enabled: boolean) {
  return useQuery({
    queryKey: ['reportes', 'resumen', filtro],
    queryFn: () => obtenerResumenReportes(filtro),
    enabled,
    staleTime: 60_000,
  });
}