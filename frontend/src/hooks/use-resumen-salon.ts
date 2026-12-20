'use client';

import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import type { ResumenSalon } from '@taco/shared';
import { obtenerSalon } from '@/services/salon.service';

export const CLAVE_SALON = ['salon'] as const;

type OpcionesResumen = Pick<UseQueryOptions<ResumenSalon>, 'enabled' | 'refetchInterval' | 'refetchOnMount' | 'staleTime'>;

/** Resumen del salón de la sucursal de la sesión. El salón y las barras comparten esta misma consulta. */
export function useResumenSalon(opciones: OpcionesResumen = {}) {
  return useQuery<ResumenSalon>({ queryKey: CLAVE_SALON, queryFn: obtenerSalon, ...opciones });
}
