import { Injectable } from '@nestjs/common';
import type { BuscarProductos, ProductoCatalogo } from '@taco/shared';
import { ProductosModel } from '../models/productos.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA SERVICE: catálogo de venta de la sucursal. No expone costos. */
@Injectable()
export class ProductosService {
  constructor(private readonly productos: ProductosModel) {}

  async listar(ctx: ContextoSolicitud, filtro: BuscarProductos): Promise<ProductoCatalogo[]> {
    const filas = await this.productos.listarActivos(ctx.sucursalId, {
      buscar: filtro.buscar,
      categoriaId: filtro.categoria,
    });
    return filas.map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      precio: Number(p.precio_venta),
      controlaStock: p.controla_stock,
      stock: p.controla_stock ? Number(p.stock_actual) : null,
      categoria: p.categoria,
      imagen: p.imagen?.ruta ?? null,
    }));
  }
}
