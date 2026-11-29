'use client';

import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { FiltrosBitacora, FiltrosBitacoraOpciones } from '@taco/shared';
import { listarBitacora, opcionesBitacora } from '@/services/bitacora.service';
import { listarDispositivos } from '@/services/dispositivos.service';
import { listarMesas } from '@/services/mesas.service';
import { listarRoles, listarUsuarios } from '@/services/usuarios.service';
import { obtenerSucursalActual, listarFotosSucursal } from '@/services/sucursales.service';
import { listarTarifas } from '@/services/tarifas.service';
import { obtenerConfiguracionTicket } from '@/services/ticket.service';
import { listarTiposMesa, listarZonas } from '@/services/zonas.service';

const RAIZ = ['ajustes'] as const;

export const CLAVE_SUCURSAL = [...RAIZ, 'sucursal'] as const;
export const CLAVE_FOTOS_SUCURSAL = [...RAIZ, 'fotos-sucursal'] as const;
export const CLAVE_ZONAS = [...RAIZ, 'zonas'] as const;
export const CLAVE_TIPOS_MESA = [...RAIZ, 'tipos-mesa'] as const;
export const CLAVE_MESAS = [...RAIZ, 'mesas'] as const;
export const CLAVE_TARIFAS = [...RAIZ, 'tarifas'] as const;
export const CLAVE_USUARIOS = [...RAIZ, 'usuarios'] as const;
export const CLAVE_ROLES = [...RAIZ, 'roles'] as const;
export const CLAVE_DISPOSITIVOS = [...RAIZ, 'dispositivos'] as const;
export const CLAVE_TICKET = [...RAIZ, 'ticket'] as const;

export function claveBitacora(filtros: FiltrosBitacora) {
  return [...RAIZ, 'bitacora', filtros] as const;
}

export function claveBitacoraOpciones(filtros: FiltrosBitacoraOpciones) {
  return [...RAIZ, 'bitacora-opciones', filtros] as const;
}

export function useSucursalAjustes(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_SUCURSAL, queryFn: obtenerSucursalActual, enabled });
}

export function useFotosSucursal(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_FOTOS_SUCURSAL, queryFn: listarFotosSucursal, enabled, staleTime: 5 * 60_000 });
}

export function useZonas(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_ZONAS, queryFn: listarZonas, enabled });
}

export function useTiposMesa(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_TIPOS_MESA, queryFn: listarTiposMesa, enabled, staleTime: 30 * 60_000 });
}

export function useMesasAdmin(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_MESAS, queryFn: listarMesas, enabled });
}

export function useTarifas(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_TARIFAS, queryFn: listarTarifas, enabled });
}

export function useUsuariosAdmin(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_USUARIOS, queryFn: listarUsuarios, enabled });
}

export function useRoles(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_ROLES, queryFn: listarRoles, enabled });
}

export function useDispositivosAdmin(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_DISPOSITIVOS, queryFn: listarDispositivos, enabled });
}

export function useTicketConfig(enabled: boolean) {
  return useQuery({ queryKey: CLAVE_TICKET, queryFn: obtenerConfiguracionTicket, enabled });
}

export function useBitacora(filtros: FiltrosBitacora, enabled: boolean) {
  return useQuery({
    queryKey: claveBitacora(filtros),
    queryFn: () => listarBitacora(filtros),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useBitacoraOpciones(filtros: FiltrosBitacoraOpciones, enabled: boolean) {
  return useQuery({
    queryKey: claveBitacoraOpciones(filtros),
    queryFn: () => opcionesBitacora(filtros),
    enabled,
    staleTime: 60_000,
  });
}

export function useInvalidarAjustes(): (claves?: readonly (readonly string[])[]) => void {
  const cliente = useQueryClient();
  return useCallback(
    (claves) => {
      if (!claves) {
        void cliente.invalidateQueries({ queryKey: RAIZ });
        return;
      }
      for (const clave of claves) {
        void cliente.invalidateQueries({ queryKey: clave });
      }
    },
    [cliente],
  );
}