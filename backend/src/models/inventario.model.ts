import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { fijarSaldoTx, leerProductoBloqueado, movimientoTx, type ProductoBloqueado } from './stock-tx.js';

export interface OperacionesInventario {
  bloquearProducto(id: string): Promise<ProductoBloqueado | null>;
  fijarSaldo(id: string, stock: Prisma.Decimal, costo: Prisma.Decimal): Promise<void>;
  movimiento(datos: Parameters<typeof movimientoTx>[2]): Promise<{ id: string }>;
  turnoAbierto(usuarioId: string): Promise<{ id: string } | null>;
  bloquearNumeroConteo(): Promise<void>;
  siguienteNumeroConteo(): Promise<number>;
  crearConteo(datos: { numero: number; observacion: string | null; usuarioId: string; fecha: Date }): Promise<{ id: string }>;
  crearDetalle(datos: {
    conteoId: string;
    productoId: string;
    stockSistema: Prisma.Decimal;
    stockContado: Prisma.Decimal;
    diferencia: Prisma.Decimal;
  }): Promise<void>;
}

/** CAPA MODEL: ajustes y conteos físicos de una sucursal. */
@Injectable()
export class InventarioModel {
  constructor(private readonly db: PrismaService) {}

  transaccion<T>(sucursalId: string, fn: (op: OperacionesInventario) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesInventario {
  return {
    bloquearProducto(id) {
      return leerProductoBloqueado(tx, sucursalId, id);
    },
    fijarSaldo(id, stock, costo) {
      return fijarSaldoTx(tx, sucursalId, id, stock, costo);
    },
    movimiento(datos) {
      return movimientoTx(tx, sucursalId, datos);
    },
    async turnoAbierto(usuarioId) {
      const buscar = (cajeroId?: string) =>
        tx.turnoCaja.findFirst({
          where: {
            sucursal_id: sucursalId,
            estado: 'ABIERTO',
            ...(cajeroId ? { cajero_id: cajeroId } : {}),
          },
          select: { id: true },
          orderBy: { abierto_en: 'desc' },
        });
      return (await buscar(usuarioId)) ?? (await buscar());
    },
    async bloquearNumeroConteo() {
      await tx.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtext(${sucursalId}), hashtext('conteo'))::text
      `;
    },
    async siguienteNumeroConteo() {
      const max = await tx.conteoInventario.aggregate({
        where: { sucursal_id: sucursalId },
        _max: { numero: true },
      });
      return (max._max.numero ?? 0) + 1;
    },
    crearConteo(datos) {
      return tx.conteoInventario.create({
        data: {
          sucursal_id: sucursalId,
          numero: datos.numero,
          estado: 'CONFIRMADO',
          observacion: datos.observacion,
          usuario_id: datos.usuarioId,
          confirmado_en: datos.fecha,
        },
        select: { id: true },
      });
    },
    async crearDetalle(datos) {
      await tx.conteoInventarioDetalle.create({
        data: {
          conteo_id: datos.conteoId,
          producto_id: datos.productoId,
          stock_sistema: datos.stockSistema,
          stock_contado: datos.stockContado,
          diferencia: datos.diferencia,
        },
      });
    },
  };
}
