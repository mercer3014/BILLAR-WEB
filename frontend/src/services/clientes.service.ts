import type { ClienteCredito } from '@taco/shared';
import { api } from '@/services/api';

export function buscarClientes(buscar: string): Promise<ClienteCredito[]> {
  return api<ClienteCredito[]>(`/clientes?buscar=${encodeURIComponent(buscar)}`);
}
