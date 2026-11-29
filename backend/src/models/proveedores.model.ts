import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionProveedor = {
  id: true,
  razon_social: true,
  nit: true,
  contacto: true,
  telefono: true,
  correo: true,
  direccion: true,
  dias_credito: true,
  estado: true,
  productos: {
    select: {
      producto_id: true,
      costo_referencial: true,
      presentacion_id: true,
      producto: { select: { nombre: true } },
    },
    orderBy: { producto: { nombre: 'asc' } },
  },
} satisfies Prisma.ProveedorSelect;

export type ProveedorFila = Prisma.ProveedorGetPayload<{ select: typeof seleccionProveedor }>;

export interface DatosProveedor {
  razon_social: string;
  nit: string | null;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  dias_credito: number;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface OperacionesProveedor {
  crear(datos: DatosProveedor): Promise<{ id: string }>;
  actualizar(id: string, datos: DatosProveedor): Promise<boolean>;
  buscar(id: string): Promise<ProveedorFila | null>;
  tieneSaldoPendiente(id: string): Promise<boolean>;
  eliminar(id: string, fecha: Date): Promise<boolean>;
  idsDeProductos(ids: string[]): Promise<string[]>;
  presentacionDelProducto(productoId: string, presentacionId: string): Promise<boolean>;
  reemplazarProductos(
    proveedorId: string,
    filas: { productoId: string; costo: Prisma.Decimal; presentacionId: string | null }[],
  ): Promise<void>;
}

/** CAPA MODEL: proveedores de la sucursal. */
@Injectable()
export class ProveedoresModel {
  constructor(private readonly db: PrismaService) {}

  listar(sucursalId: string): Promise<ProveedorFila[]> {
    return this.db.proveedor.findMany({
      where: { sucursal_id: sucursalId, eliminado_en: null },
      select: seleccionProveedor,
      orderBy: { razon_social: 'asc' },
      take: 300,
    });
  }

  transaccion<T>(sucursalId: string, fn: (op: OperacionesProveedor) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesProveedor {
  return {
    crear(datos) {
      return tx.proveedor.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true } });
    },
    async actualizar(id, datos) {
      const r = await tx.proveedor.updateMany({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        data: datos,
      });
      return r.count > 0;
    },
    buscar(id) {
      return tx.proveedor.findFirst({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        select: seleccionProveedor,
      });
    },
    async tieneSaldoPendiente(id) {
      const n = await tx.compra.count({
        where: { sucursal_id: sucursalId, proveedor_id: id, estado: 'REGISTRADA', saldo: { gt: 0 } },
      });
      return n > 0;
    },
    async eliminar(id, fecha) {
      const r = await tx.proveedor.updateMany({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        data: { estado: 'INACTIVO', eliminado_en: fecha },
      });
      return r.count > 0;
    },
    async idsDeProductos(ids) {
      const filas = await tx.producto.findMany({
        where: { sucursal_id: sucursalId, eliminado_en: null, id: { in: ids } },
        select: { id: true },
      });
      return filas.map((f) => f.id);
    },
    async presentacionDelProducto(productoId, presentacionId) {
      const n = await tx.presentacion.count({
        where: { id: presentacionId, producto_id: productoId, estado: 'ACTIVO' },
      });
      return n > 0;
    },
    async reemplazarProductos(proveedorId, filas) {
      await tx.proveedorProducto.deleteMany({ where: { proveedor_id: proveedorId } });
      if (filas.length === 0) return;
      await tx.proveedorProducto.createMany({
        data: filas.map((f) => ({
          proveedor_id: proveedorId,
          producto_id: f.productoId,
          presentacion_id: f.presentacionId,
          costo_referencial: f.costo,
        })),
      });
    },
  };
}
