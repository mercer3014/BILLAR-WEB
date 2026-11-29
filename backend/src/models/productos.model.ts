import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionProducto = {
  id: true,
  codigo: true,
  nombre: true,
  precio_venta: true,
  controla_stock: true,
  stock_actual: true,
  categoria: { select: { id: true, nombre: true } },
  imagen: { select: { ruta: true } },
} satisfies Prisma.ProductoSelect;

export type ProductoFila = Prisma.ProductoGetPayload<{ select: typeof seleccionProducto }>;

export interface FiltroProductos {
  buscar?: string | undefined;
  categoriaId?: string | undefined;
}

/** CAPA MODEL: catálogo de productos activos de una sucursal. */
@Injectable()
export class ProductosModel {
  constructor(private readonly db: PrismaService) {}

  listarActivos(sucursalId: string, { buscar, categoriaId }: FiltroProductos): Promise<ProductoFila[]> {
    return this.db.producto.findMany({
      where: {
        sucursal_id: sucursalId,
        estado: 'ACTIVO',
        eliminado_en: null,
        categoria: { estado: 'ACTIVO', eliminado_en: null },
        ...(categoriaId ? { categoria_id: categoriaId } : {}),
        ...(buscar
          ? {
              OR: [
                { nombre: { contains: buscar, mode: 'insensitive' as const } },
                { codigo: { contains: buscar, mode: 'insensitive' as const } },
                { codigo_barras: buscar },
              ],
            }
          : {}),
      },
      select: seleccionProducto,
      orderBy: [{ categoria: { orden: 'asc' } }, { nombre: 'asc' }],
      take: 500,
    });
  }
}
