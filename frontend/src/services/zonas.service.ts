import type {
  ActualizarZona,
  CrearZona,
  OrdenarZonas,
  TipoMesaOpcion,
  ZonaDetalle,
} from '@taco/shared';
import { api } from '@/services/api';

export function listarZonas(): Promise<ZonaDetalle[]> {
  return api<ZonaDetalle[]>('/zonas');
}

export function crearZona(datos: CrearZona): Promise<ZonaDetalle> {
  return api<ZonaDetalle>('/zonas', { method: 'POST', body: datos });
}

export function actualizarZona(id: string, datos: ActualizarZona): Promise<ZonaDetalle> {
  return api<ZonaDetalle>(`/zonas/${id}`, { method: 'PATCH', body: datos });
}

export function ordenarZonas(datos: OrdenarZonas): Promise<void> {
  return api<void>('/zonas/orden', { method: 'PUT', body: datos });
}

export function listarTiposMesa(): Promise<TipoMesaOpcion[]> {
  return api<TipoMesaOpcion[]>('/tipos-mesa');
}