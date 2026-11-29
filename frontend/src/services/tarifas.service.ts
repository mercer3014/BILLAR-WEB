import type {
  ActualizarTarifa,
  CambiarEstadoTarifa,
  CrearTarifa,
  TarifaDetalle,
} from '@taco/shared';
import { api } from '@/services/api';

export function listarTarifas(): Promise<TarifaDetalle[]> {
  return api<TarifaDetalle[]>('/tarifas');
}

export function crearTarifa(datos: CrearTarifa): Promise<TarifaDetalle> {
  return api<TarifaDetalle>('/tarifas', { method: 'POST', body: datos });
}

export function actualizarTarifa(id: string, datos: ActualizarTarifa): Promise<TarifaDetalle> {
  return api<TarifaDetalle>(`/tarifas/${id}`, { method: 'PUT', body: datos });
}

export function cambiarEstadoTarifa(id: string, datos: CambiarEstadoTarifa): Promise<TarifaDetalle> {
  return api<TarifaDetalle>(`/tarifas/${id}/estado`, { method: 'PATCH', body: datos });
}