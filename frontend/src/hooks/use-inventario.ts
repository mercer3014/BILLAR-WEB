'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { CLAVE_PRODUCTOS } from '@/hooks/use-cuenta';
import {
  obtenerAlertas,
  obtenerCategorias,
  obtenerCompras,
  obtenerFichas,
  obtenerProveedores,
  obtenerUnidades,
} from '@/services/inventario.service';

export const CLAVE_INVENTARIO = ['inventario'] as const;

export function useFichas(enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'fichas'],
    queryFn: obtenerFichas,
    enabled,
    refetchOnMount: 'always',
  });
}

export function useCategorias(enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'categorias'],
    queryFn: obtenerCategorias,
    enabled,
  });
}

export function useUnidades(enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'unidades'],
    queryFn: obtenerUnidades,
    enabled,
    staleTime: 10 * 60_000,
  });
}

export function useAlertas(enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'alertas'],
    queryFn: obtenerAlertas,
    enabled,
    refetchOnMount: 'always',
  });
}

export function useCompras(enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'compras'],
    queryFn: obtenerCompras,
    enabled,
    refetchOnMount: 'always',
  });
}

export function useProveedores(enabled = true) {
  return useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'proveedores'],
    queryFn: obtenerProveedores,
    enabled,
    refetchOnMount: 'always',
  });
}

/** Tras cambiar catálogo, stock o compras: la ficha y el salón vuelven a pedir datos. */
export function useInvalidarInventario(): () => void {
  const cliente = useQueryClient();
  return useCallback(() => {
    void cliente.invalidateQueries({ queryKey: CLAVE_INVENTARIO });
    void cliente.invalidateQueries({ queryKey: CLAVE_PRODUCTOS });
  }, [cliente]);
}
