import type { ActualizarMesa, CrearMesa, MesaAdministrada } from '@taco/shared';
import { api } from '@/services/api';

export function listarMesas(): Promise<MesaAdministrada[]> {
  return api<MesaAdministrada[]>('/mesas');
}

export function obtenerMesa(id: string): Promise<MesaAdministrada> {
  return api<MesaAdministrada>(`/mesas/${id}`);
}

export function crearMesa(datos: CrearMesa): Promise<MesaAdministrada> {
  return api<MesaAdministrada>('/mesas', { method: 'POST', body: datos });
}

export function actualizarMesa(id: string, datos: ActualizarMesa): Promise<MesaAdministrada> {
  return api<MesaAdministrada>(`/mesas/${id}`, { method: 'PATCH', body: datos });
}