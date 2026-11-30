import type { ListaBarra } from '@taco/shared';
import { api } from '@/services/api';

export function listarBarra(): Promise<ListaBarra> {
  return api<ListaBarra>('/barra');
}

export function marcarListo(itemId: string): Promise<void> {
  return api(`/barra/items/${itemId}/listo`, { method: 'POST' });
}

export function marcarEntregado(itemId: string): Promise<void> {
  return api(`/barra/items/${itemId}/entregado`, { method: 'POST' });
}

export function marcarPedidoListo(cuentaId: string): Promise<void> {
  return api(`/barra/cuentas/${cuentaId}/todo-listo`, { method: 'POST' });
}