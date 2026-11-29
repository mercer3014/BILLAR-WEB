import type {
  ActualizarCliente,
  ClienteDetalle,
  CobrarFiado,
  CrearCliente,
  EstadoCuentaCliente,
  ResultadoCobroFiado,
} from '@taco/shared';
import { api } from '@/services/api';

export function buscarClientes(buscar: string): Promise<ClienteDetalle[]> {
  const qs = buscar ? `?buscar=${encodeURIComponent(buscar)}` : '';
  return api<ClienteDetalle[]>(`/clientes${qs}`);
}

export function obtenerEstadoCuentaCliente(clienteId: string): Promise<EstadoCuentaCliente> {
  return api<EstadoCuentaCliente>(`/clientes/${clienteId}`);
}

export function crearCliente(datos: CrearCliente): Promise<ClienteDetalle> {
  return api<ClienteDetalle>('/clientes', { method: 'POST', body: datos });
}

export function actualizarCliente(clienteId: string, datos: ActualizarCliente): Promise<ClienteDetalle> {
  return api<ClienteDetalle>(`/clientes/${clienteId}`, { method: 'PATCH', body: datos });
}

export function eliminarCliente(clienteId: string): Promise<void> {
  return api<void>(`/clientes/${clienteId}`, { method: 'DELETE' });
}

export function cobrarFiadoCliente(clienteId: string, datos: CobrarFiado): Promise<ResultadoCobroFiado> {
  return api<ResultadoCobroFiado>(`/clientes/${clienteId}/cobrar-fiado`, { method: 'POST', body: datos });
}
