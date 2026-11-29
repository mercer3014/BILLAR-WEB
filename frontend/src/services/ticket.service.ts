import type { ConfiguracionTicketDetalle } from '@taco/shared';
import { api } from '@/services/api';

export function obtenerConfiguracionTicket(): Promise<ConfiguracionTicketDetalle> {
  return api<ConfiguracionTicketDetalle>('/ticket');
}

export function guardarConfiguracionTicket(datos: ConfiguracionTicketDetalle): Promise<ConfiguracionTicketDetalle> {
  return api<ConfiguracionTicketDetalle>('/ticket', { method: 'PUT', body: datos });
}