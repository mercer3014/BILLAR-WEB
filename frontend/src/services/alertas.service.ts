import type { ListaAlertas } from '@taco/shared';
import { api } from '@/services/api';

export function obtenerAlertas(opciones?: { todas?: boolean; sucursalId?: string }): Promise<ListaAlertas> {
  const q = new URLSearchParams();
  if (opciones?.todas) q.set('todas', '1');
  else if (opciones?.sucursalId) q.set('sucursalId', opciones.sucursalId);
  const consulta = q.toString();
  return api<ListaAlertas>(`/alertas${consulta ? `?${consulta}` : ''}`);
}
