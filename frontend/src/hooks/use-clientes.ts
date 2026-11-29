'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { CLAVE_COBROS } from '@/hooks/use-cuenta';
import { CLAVE_SALON } from '@/hooks/use-resumen-salon';
import { buscarClientes, obtenerEstadoCuentaCliente } from '@/services/clientes.service';
import { listarReservasDia } from '@/services/reservas.service';

export const CLAVE_CLIENTES = ['clientes'] as const;
export const CLAVE_ESTADO_CUENTA = ['cliente', 'estado-cuenta'] as const;
export const CLAVE_RESERVAS = ['reservas'] as const;

export function useClientes(buscar: string, enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_CLIENTES, buscar],
    queryFn: () => buscarClientes(buscar),
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useEstadoCuentaCliente(clienteId: string | null, enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_ESTADO_CUENTA, clienteId],
    queryFn: () => obtenerEstadoCuentaCliente(clienteId!),
    enabled: Boolean(clienteId) && enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useReservasDia(fecha: string, enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_RESERVAS, fecha],
    queryFn: () => listarReservasDia(fecha),
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useInvalidarClientesYReservas(): () => void {
  const cliente = useQueryClient();
  return useCallback(() => {
    void cliente.invalidateQueries({ queryKey: CLAVE_CLIENTES });
    void cliente.invalidateQueries({ queryKey: CLAVE_ESTADO_CUENTA });
    void cliente.invalidateQueries({ queryKey: CLAVE_RESERVAS });
    void cliente.invalidateQueries({ queryKey: CLAVE_SALON });
    void cliente.invalidateQueries({ queryKey: CLAVE_COBROS });
  }, [cliente]);
}
