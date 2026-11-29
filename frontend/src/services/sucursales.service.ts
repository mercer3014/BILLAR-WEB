import type { ActualizarSucursal, FotoDisponible, SucursalDetalle } from '@taco/shared';
import { api } from '@/services/api';

export function obtenerSucursalActual(): Promise<SucursalDetalle> {
  return api<SucursalDetalle>('/sucursales/actual');
}

export function listarFotosSucursal(): Promise<FotoDisponible[]> {
  return api<FotoDisponible[]>('/sucursales/actual/fotos');
}

export function actualizarSucursalActual(datos: ActualizarSucursal): Promise<SucursalDetalle> {
  return api<SucursalDetalle>('/sucursales/actual', { method: 'PUT', body: datos });
}