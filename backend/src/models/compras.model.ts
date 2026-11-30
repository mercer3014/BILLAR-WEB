import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  bloquearProductosTx,
  fijarSaldoTx,
  leerProductoBloqueado,
  movimientoTx,
  type ProductoBloqueado,
} from './stock-tx.js';

const seleccionCompra = {
  id: true,
  numero: true,
  fecha: true,
  numero_documento: true,
  condicion: true,
  subtotal: true,
  descuento: true,
  total: true,
  saldo: true,
  estado: true,
  motivo_anulacion: true,
  proveedor: { select: { id: true, razon_social: true } },
  items: {
    select: {
      id: true,
      producto_id: true,
      presentacion_id: true,
      cantidad: true,
      factor: true,
      cantidad_base: true,
      costo_unitario: true,
      subtotal: true,
      producto: { select: { nombre: true } },
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.CompraSelect;

export type CompraFila = Prisma.CompraGetPayload<{ select: typeof seleccionCompra }>;

export interface ProveedorDeCompra {
  id: string;
  razon_social: string;
  estado: 'ACTIVO' | 'INACTIVO';
  dias_credito: number;
}

export interface ItemCompraNuevo {
  producto_id: string;
  presentacion_id: string | null;
  cantidad: Prisma.Decimal;
  factor: Prisma.Decimal;
  cantidad_base: Prisma.Decimal;
  costo_unitario: Prisma.Decimal;
  subtotal: Prisma.Decimal;
}

export interface CompraNueva {
  proveedor_id: string;
  numero: number;
  numero_documento: string | null;
  fecha: Date;
  condicion: 'CONTADO' | 'CREDITO';
  vence_en: Date | null;
  subtotal: Prisma.Decimal;
  descuento: Prisma.Decimal;
  total: Prisma.Decimal;
  saldo: Prisma.Decimal;
  registrada_por_id: string;
}

export interface OperacionesCompra {
  bloquearProductos(ids: readonly string[]): Promise<void>;
  bloquearProducto(id: string): Promise<ProductoBloqueado | null>;
  fijarSaldo(id: string, stock: Prisma.Decimal, costo: Prisma.Decimal): Promise<void>;
  movimiento(datos: Parameters<typeof movimientoTx>[2]): Promise<void>;
  buscarProveedor(id: string): Promise<ProveedorDeCompra | null>;
  buscarPresentacion(productoId: string, presentacionId: string): Promise<{ factor: Prisma.Decimal } | null>;
  siguienteNumero(): Promise<number>;
  crearCompra(datos: CompraNueva): Promise<{ id: string; numero: number }>;
  crearItem(compraId: string, datos: ItemCompraNuevo): Promise<{ id: string }>;
  bloquearCompra(id: string): Promise<CompraFila | null>;
  anular(id: string, motivo: string, fecha: Date): Promise<boolean>;
  pagosVigentes(compraId: string): Promise<number>;
}

/** CAPA MODEL: compras de la sucursal. El stock se mueve en la misma transacción. */
@Injectable()
export class ComprasModel {
  constructor(private readonly db: PrismaService) {}

  listar(sucursalId: string): Promise<CompraFila[]> {
    return this.db.compra.findMany({
      where: { sucursal_id: sucursalId },
      select: seleccionCompra,
      orderBy: [{ numero: 'desc' }],
      take: 100,
    });
  }

  buscar(sucursalId: string, id: string): Promise<CompraFila | null> {
    return this.db.compra.findFirst({ where: { id, sucursal_id: sucursalId }, select: seleccionCompra });
  }

  transaccion<T>(sucursalId: string, fn: (op: OperacionesCompra) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesCompra {
  return {
    bloquearProductos(ids) {
      return bloquearProductosTx(tx, sucursalId, ids);
    },
    bloquearProducto(id) {
      return leerProductoBloqueado(tx, sucursalId, id);
    },
    fijarSaldo(id, stock, costo) {
      return fijarSaldoTx(tx, sucursalId, id, stock, costo);
    },
    async movimiento(datos) {
      await movimientoTx(tx, sucursalId, datos);
    },
    buscarProveedor(id) {
      return tx.proveedor.findFirst({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        select: { id: true, razon_social: true, estado: true, dias_credito: true },
      });
    },
    buscarPresentacion(productoId, presentacionId) {
      return tx.presentacion.findFirst({
        where: { id: presentacionId, producto_id: productoId, estado: 'ACTIVO' },
        select: { factor: true },
      });
    },
    async siguienteNumero() {
      const fila = await tx.correlativo.upsert({
        where: { sucursal_id_tipo: { sucursal_id: sucursalId, tipo: 'COMPRA' } },
        create: { sucursal_id: sucursalId, tipo: 'COMPRA', ultimo_numero: 1 },
        update: { ultimo_numero: { increment: 1 } },
        select: { ultimo_numero: true },
      });
      return fila.ultimo_numero;
    },
    crearCompra(datos) {
      return tx.compra.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true, numero: true } });
    },
    crearItem(compraId, datos) {
      return tx.compraItem.create({ data: { ...datos, compra_id: compraId }, select: { id: true } });
    },
    async bloquearCompra(id) {
      await tx.$queryRaw`
        SELECT id FROM compra WHERE id = ${id}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return tx.compra.findFirst({ where: { id, sucursal_id: sucursalId }, select: seleccionCompra });
    },
    async anular(id, motivo, fecha) {
      const r = await tx.compra.updateMany({
        where: { id, sucursal_id: sucursalId, estado: 'REGISTRADA' },
        data: { estado: 'ANULADA', anulado_en: fecha, motivo_anulacion: motivo, saldo: 0 },
      });
      return r.count > 0;
    },
    pagosVigentes(compraId) {
      return tx.pagoProveedor.count({ where: { compra_id: compraId, estado: 'REGISTRADO' } });
    },
  };
}
