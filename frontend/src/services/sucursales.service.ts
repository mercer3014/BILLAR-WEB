import type {
  ActualizarSucursal,
  DatosSucursal,
  FotoDisponible,
  ListadoSucursales,
  SucursalDatos,
  SucursalDetalle,
} from '@taco/shared';
import { api } from '@/services/api';

export function listarSucursales(): Promise<ListadoSucursales> {
  return api<ListadoSucursales>('/sucursales');
}

export function crearSucursal(datos: DatosSucursal): Promise<SucursalDatos> {
  return api<SucursalDatos>('/sucursales', { method: 'POST', body: datos });
}

export function actualizarDatosSucursal(id: string, datos: DatosSucursal): Promise<SucursalDatos> {
  return api<SucursalDatos>(`/sucursales/${id}`, { method: 'PATCH', body: datos });
}

export function desactivarSucursal(id: string): Promise<{ id: string }> {
  return api<{ id: string }>(`/sucursales/${id}/desactivar`, { method: 'POST' });
}

export function obtenerSucursalActual(): Promise<SucursalDetalle> {
  return api<SucursalDetalle>('/sucursales/actual');
}

export function listarFotosSucursal(): Promise<FotoDisponible[]> {
  return api<FotoDisponible[]>('/sucursales/actual/fotos');
}

export function actualizarSucursalActual(datos: ActualizarSucursal): Promise<SucursalDetalle> {
  return api<SucursalDetalle>('/sucursales/actual', { method: 'PUT', body: datos });
}