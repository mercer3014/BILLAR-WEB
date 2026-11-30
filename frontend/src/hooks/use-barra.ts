import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { listarBarra } from '@/services/barra.service';

export const CLAVE_BARRA = ['barra', 'lista'] as const;

export function useListaBarra(opts?: { refetchInterval?: number | false; enabled?: boolean }) {
  return useQuery({
    queryKey: CLAVE_BARRA,
    queryFn: listarBarra,
    refetchInterval: opts?.refetchInterval,
    enabled: opts?.enabled ?? true,
  });
}

export function useInvalidarBarra() {
  const qc = useQueryClient();
  return useCallback(() => void qc.invalidateQueries({ queryKey: CLAVE_BARRA }), [qc]);
}