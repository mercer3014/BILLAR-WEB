import type { PanelDueno } from '@taco/shared';
import { api } from '@/services/api';

export function obtenerPanel(sucursalId?: string | 'todas'): Promise<PanelDueno> {
  const q = new URLSearchParams();
  if (sucursalId) q.set('sucursalId', sucursalId);
  const consulta = q.toString();
  return api<PanelDueno>(`/panel${consulta ? `?${consulta}` : ''}`);
}
