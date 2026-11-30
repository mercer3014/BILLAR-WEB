import type {
  ActualizarProducto,
  AjusteInventario,
  AlertaStock,
  AnularCompra,
  CategoriaProductoApi,
  CompraDetalle,
  ConteoInventario,
  CrearProducto,
  FichaProducto,
  GuardarCategoria,
  MarcarCategoriaBarra,
  GuardarProveedor,
  LineaKardex,
  ProveedorFicha,
  RegistrarCompra,
  ResultadoAjuste,
  ResultadoConteo,
  UnidadMedidaApi,
} from '@taco/shared';
import { api } from '@/services/api';

export function obtenerFichas(): Promise<FichaProducto[]> {
  return api<FichaProducto[]>('/productos/fichas');
}

export function obtenerCategorias(): Promise<CategoriaProductoApi[]> {
  return api<CategoriaProductoApi[]>('/productos/categorias');
}

export function obtenerUnidades(): Promise<UnidadMedidaApi[]> {
  return api<UnidadMedidaApi[]>('/productos/unidades');
}

export function obtenerAlertas(): Promise<AlertaStock[]> {
  return api<AlertaStock[]>('/productos/alertas');
}

export function obtenerKardex(productoId: string): Promise<LineaKardex[]> {
  return api<LineaKardex[]>(`/productos/${productoId}/kardex`);
}

export function crearProducto(datos: CrearProducto): Promise<FichaProducto> {
  return api<FichaProducto>('/productos', { method: 'POST', body: datos });
}

export function actualizarProducto(id: string, datos: ActualizarProducto): Promise<FichaProducto> {
  return api<FichaProducto>(`/productos/${id}`, { method: 'PATCH', body: datos });
}

export function eliminarProducto(id: string, version: number): Promise<{ id: string }> {
  return api<{ id: string }>(`/productos/${id}/eliminar`, { method: 'POST', body: { version } });
}

export function crearCategoria(datos: GuardarCategoria): Promise<CategoriaProductoApi> {
  return api<CategoriaProductoApi>('/productos/categorias', { method: 'POST', body: datos });
}

export function actualizarCategoria(id: string, datos: GuardarCategoria): Promise<CategoriaProductoApi> {
  return api<CategoriaProductoApi>(`/productos/categorias/${id}`, { method: 'PATCH', body: datos });
}

export function eliminarCategoria(id: string): Promise<{ id: string }> {
  return api<{ id: string }>(`/productos/categorias/${id}`, { method: 'DELETE' });
}

export function marcarCategoriaVaABarra(id: string, datos: MarcarCategoriaBarra): Promise<{ actualizados: number }> {
  return api<{ actualizados: number }>(`/productos/categorias/${id}/va-a-barra`, { method: 'POST', body: datos });
}

export function ajustarStock(datos: AjusteInventario): Promise<ResultadoAjuste> {
  return api<ResultadoAjuste>('/inventario/ajustes', { method: 'POST', body: datos });
}

export function registrarConteo(datos: ConteoInventario): Promise<ResultadoConteo> {
  return api<ResultadoConteo>('/inventario/conteos', { method: 'POST', body: datos });
}

export function obtenerCompras(): Promise<CompraDetalle[]> {
  return api<CompraDetalle[]>('/compras');
}

export function registrarCompra(datos: RegistrarCompra): Promise<CompraDetalle> {
  return api<CompraDetalle>('/compras', { method: 'POST', body: datos });
}

export function anularCompra(id: string, datos: AnularCompra): Promise<CompraDetalle> {
  return api<CompraDetalle>(`/compras/${id}/anular`, { method: 'POST', body: datos });
}

export function obtenerProveedores(): Promise<ProveedorFicha[]> {
  return api<ProveedorFicha[]>('/proveedores');
}

export function crearProveedor(datos: GuardarProveedor): Promise<ProveedorFicha> {
  return api<ProveedorFicha>('/proveedores', { method: 'POST', body: datos });
}

export function actualizarProveedor(id: string, datos: GuardarProveedor): Promise<ProveedorFicha> {
  return api<ProveedorFicha>(`/proveedores/${id}`, { method: 'PATCH', body: datos });
}

export function eliminarProveedor(id: string): Promise<{ id: string }> {
  return api<{ id: string }>(`/proveedores/${id}`, { method: 'DELETE' });
}
