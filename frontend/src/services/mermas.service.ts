import type { FiltroMermas, ProductoParaMerma, RegistrarMerma, RespuestaMermas, ResultadoMerma } from '@taco/shared';
import { api } from '@/services/api';

export function obtenerProductosMerma(): Promise<ProductoParaMerma[]> {
  return api<ProductoParaMerma[]>('/mermas/productos');
}

export function registrarMerma(datos: RegistrarMerma): Promise<ResultadoMerma> {
  return api<ResultadoMerma>('/mermas', { method: 'POST', body: datos });
}

export function obtenerMermas(filtro: FiltroMermas = {}): Promise<RespuestaMermas> {
  const q = new URLSearchParams();
  if (filtro.desde) q.set('desde', filtro.desde);
  if (filtro.hasta) q.set('hasta', filtro.hasta);
  if (filtro.turnoId) q.set('turnoId', filtro.turnoId);
  if (filtro.clase) q.set('clase', filtro.clase);
  const sufijo = q.toString();
  return api<RespuestaMermas>(sufijo ? `/mermas?${sufijo}` : '/mermas');
}
