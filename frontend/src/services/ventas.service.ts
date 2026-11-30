import type { CrearVentaMostrador, DetalleCuenta, ListaVentasMostrador, ListarVentasMostrador } from '@taco/shared';
import { api } from './api';

export function crearVenta(datos: CrearVentaMostrador): Promise<DetalleCuenta> {
  return api<DetalleCuenta>('/ventas', { method: 'POST', body: datos });
}

export function listarVentas(parametros: ListarVentasMostrador = { pagina: 1, porPagina: 50 }): Promise<ListaVentasMostrador> {
  const q = new URLSearchParams();
  q.set('pagina', String(parametros.pagina));
  q.set('porPagina', String(parametros.porPagina));
  if (parametros.desde) q.set('desde', parametros.desde);
  if (parametros.hasta) q.set('hasta', parametros.hasta);
  if (parametros.estado) q.set('estado', parametros.estado);
  return api<ListaVentasMostrador>(`/ventas?${q}`);
}