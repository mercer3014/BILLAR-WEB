import type {
  ActualizarReserva,
  AgendaReservasDia,
  CrearReserva,
  ReservaDetalle,
} from '@taco/shared';
import { api } from '@/services/api';

export function listarReservasDia(fecha?: string): Promise<AgendaReservasDia> {
  const qs = fecha ? `?fecha=${encodeURIComponent(fecha)}` : '';
  return api<AgendaReservasDia>(`/reservas${qs}`);
}

export function crearReserva(datos: CrearReserva): Promise<ReservaDetalle> {
  return api<ReservaDetalle>('/reservas', { method: 'POST', body: datos });
}

export function actualizarReserva(reservaId: string, datos: ActualizarReserva): Promise<ReservaDetalle> {
  return api<ReservaDetalle>(`/reservas/${reservaId}`, { method: 'PATCH', body: datos });
}

export function cancelarReserva(reservaId: string): Promise<ReservaDetalle> {
  return api<ReservaDetalle>(`/reservas/${reservaId}/cancelar`, { method: 'POST', body: {} });
}

export function marcarNoShowReserva(reservaId: string): Promise<ReservaDetalle> {
  return api<ReservaDetalle>(`/reservas/${reservaId}/no-show`, { method: 'POST', body: {} });
}
