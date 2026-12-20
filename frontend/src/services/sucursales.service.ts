import type {
  ActualizarSucursal,
  DatosSucursal,
  GuardarMarcaNegocio,
  ListadoSucursales,
  MarcaNegocio,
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

export function actualizarSucursalActual(datos: ActualizarSucursal): Promise<SucursalDetalle> {
  return api<SucursalDetalle>('/sucursales/actual', { method: 'PUT', body: datos });
}

/** Logo y nombre comercial del negocio (toda la organización). */
export function obtenerMarcaNegocio(): Promise<MarcaNegocio> {
  return api<MarcaNegocio>('/organizacion/marca');
}

export function guardarMarcaNegocio(datos: GuardarMarcaNegocio): Promise<MarcaNegocio> {
  return api<MarcaNegocio>('/organizacion/marca', { method: 'PUT', body: datos });
}
