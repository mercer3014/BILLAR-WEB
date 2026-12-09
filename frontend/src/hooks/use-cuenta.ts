'use client';

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { CLAVE_SALON } from '@/hooks/use-resumen-salon';
import { obtenerCuenta, obtenerMetodosPago, obtenerProductos } from '@/services/cuentas.service';
import { CLAVE_VENTAS } from '@/views/pantalla-ventas';

export const CLAVE_CUENTA = ['cuenta'] as const;
export const CLAVE_PRODUCTOS = ['productos'] as const;
export const CLAVE_METODOS_PAGO = ['metodos-pago'] as const;
const CODIGOS_METODO_PAGO_PERMITIDOS = new Set(['EFECTIVO', 'QR']);
/** Pagos por verificar, cuentas por cobrar y tickets recientes (pantalla de caja) */
export const CLAVE_COBROS = ['caja', 'cobros'] as const;

/** Detalle de una cuenta. El tiempo lo calcula el servidor en cada pedido. */
export function useCuenta(
  cuentaId: string,
  { refetchInterval = false as number | false, enabled = true } = {},
) {
  return useQuery({
    queryKey: [...CLAVE_CUENTA, cuentaId],
    queryFn: () => obtenerCuenta(cuentaId),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval,
    enabled: enabled && cuentaId.length > 0,
  });
}

export function useProductos() {
  return useQuery({ queryKey: CLAVE_PRODUCTOS, queryFn: obtenerProductos, refetchOnMount: 'always' });
}

export function useMetodosPago() {
  return useQuery({
    queryKey: CLAVE_METODOS_PAGO,
    queryFn: obtenerMetodosPago,
    select: (metodos) => metodos.filter((metodo) => CODIGOS_METODO_PAGO_PERMITIDOS.has(metodo.codigo.toUpperCase())),
  });
}

/** Lo que cambia con cualquier operación de mesa: salón, cuentas y stock. */
export function invalidarOperacion(cliente: QueryClient): void {
  void cliente.invalidateQueries({ queryKey: CLAVE_SALON });
  void cliente.invalidateQueries({ queryKey: CLAVE_CUENTA });
  void cliente.invalidateQueries({ queryKey: CLAVE_PRODUCTOS });
  void cliente.invalidateQueries({ queryKey: CLAVE_COBROS });
  void cliente.invalidateQueries({ queryKey: CLAVE_VENTAS });
}

export function useInvalidarOperacion(): () => void {
  const cliente = useQueryClient();
  return useCallback(() => invalidarOperacion(cliente), [cliente]);
}
