import type { ConfiguracionTicketDetalle, ConfiguracionTicketVista } from '@taco/shared';
import { api } from '@/services/api';

export function obtenerConfiguracionTicket(): Promise<ConfiguracionTicketVista> {
  return api<ConfiguracionTicketVista>('/ticket');
}

export function guardarConfiguracionTicket(datos: ConfiguracionTicketDetalle): Promise<ConfiguracionTicketVista> {
  return api<ConfiguracionTicketVista>('/ticket', { method: 'PUT', body: datos });
}