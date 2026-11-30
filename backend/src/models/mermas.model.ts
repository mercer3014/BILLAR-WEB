import { Injectable } from '@nestjs/common';
import type { ClaseMerma } from '@taco/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  bloquearProductosTx,
  fijarSaldoTx,
  leerProductoBloqueado,
  movimientoTx,
  type ProductoBloqueado,
} from './stock-tx.js';

const persona = { select: { persona: { select: { nombres: true, apellidos: true } } } } satisfies Prisma.UsuarioDefaultArgs;

const seleccionProductoMerma = {
  id: true,
  nombre: true,
  tipo: true,
  estado: true,
  controla_stock: true,
  stock_actual: true,
  costo_promedio: true,
  componentes: {
    select: {
      cantidad: true,
      componente: {
        select: {
          id: true,
          nombre: true,
          tipo: true,
          estado: true,
          controla_stock: true,
          stock_actual: true,
          costo_promedio: true,
        },
      },
    },
  },
} satisfies Prisma.ProductoSelect;

const seleccionCatalogoMerma = {
  id: true,
  codigo: true,
  codigo_barras: true,
  nombre: true,
  tipo: true,
  controla_stock: true,
  stock_actual: true,
  costo_promedio: true,
  categoria: { select: { nombre: true } },
  unidad_medida: { select: { abreviatura: true } },
  imagen: { select: { id: true, ruta: true } },
  componentes: {
    select: {
      cantidad: true,
      componente: {
        select: {
          id: true,
          tipo: true,
          controla_stock: true,
          stock_actual: true,
          costo_promedio: true,
        },
      },
    },
  },
} satisfies Prisma.ProductoSelect;

const seleccionListadoMerma = {
  id: true,
  fecha: true,
  tipo: true,
  clase_ajuste: true,
  cantidad: true,
  costo_unitario: true,
  motivo: true,
  turno_id: true,
  producto: {
    select: {
      id: true,
      codigo: true,
      nombre: true,
      unidad_medida: { select: { abreviatura: true } },
    },
  },
  usuario: persona,
  turno: { select: { numero: true } },
} satisfies Prisma.MovimientoInventarioSelect;

export type ProductoMermaFila = Prisma.ProductoGetPayload<{ select: typeof seleccionProductoMerma }>;
export type CatalogoMermaFila = Prisma.ProductoGetPayload<{ select: typeof seleccionCatalogoMerma }>;
export type MermaListadoFila = Prisma.MovimientoInventarioGetPayload<{ select: typeof seleccionListadoMerma }>;

export interface FiltroListadoMermasDb {
  desde?: Date;
  hastaExclusiva?: Date;
  turnoId?: string;
  clase?: ClaseMerma;
}

export interface OperacionesMerma {
  buscarProductoConReceta(productoId: string): Promise<ProductoMermaFila | null>;
  bloquearProductos(ids: readonly string[]): Promise<void>;
  leerProductoBloqueado(productoId: string): Promise<ProductoBloqueado | null>;
  fijarSaldo(productoId: string, stock: Prisma.Decimal, costo: Prisma.Decimal): Promise<void>;
  movimiento(datos: Parameters<typeof movimientoTx>[2]): Promise<{ id: string }>;
  turnoAbierto(usuarioId: string): Promise<{ id: string } | null>;
}

/**
 * CAPA MODEL: mermas fuera de cuenta (registro con receta/stock y consultas de una sucursal).
 * Toda consulta filtra por `sucursalId`.
 */
@Injectable()
export class MermasModel {
  constructor(private readonly db: PrismaService) {}

  transaccion<T>(sucursalId: string, fn: (op: OperacionesMerma) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }

  async zonaHorariaSucursal(sucursalId: string): Promise<string> {
    const suc = await this.db.sucursal.findFirst({
      where: { id: sucursalId },
      select: { zona_horaria: true },
    });
    return suc?.zona_horaria ?? 'America/La_Paz';
  }

  listar(sucursalId: string, f: FiltroListadoMermasDb): Promise<MermaListadoFila[]> {
    return this.db.movimientoInventario.findMany({
      where: {
        sucursal_id: sucursalId,
        tipo: { in: ['MERMA', 'CONSUMO_INTERNO'] },
        cantidad: { lt: 0 },
        ...(f.turnoId ? { turno_id: f.turnoId } : {}),
        ...(f.clase ? { clase_ajuste: f.clase } : {}),
        ...(f.desde || f.hastaExclusiva
          ? {
              fecha: {
                ...(f.desde ? { gte: f.desde } : {}),
                ...(f.hastaExclusiva ? { lt: f.hastaExclusiva } : {}),
              },
            }
          : {}),
      },
      select: seleccionListadoMerma,
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: 500,
    });
  }

  async listarProductosParaMerma(
    sucursalId: string,
    desdeVentas: Date,
  ): Promise<{ productos: CatalogoMermaFila[]; ventasPorProducto: Map<string, number> }> {
    const [productos, vendidos] = await Promise.all([
      this.db.producto.findMany({
        where: {
          sucursal_id: sucursalId,
          estado: 'ACTIVO',
          eliminado_en: null,
          OR: [{ controla_stock: true }, { tipo: { in: ['COMBO', 'PREPARADO'] } }],
        },
        select: seleccionCatalogoMerma,
        orderBy: { nombre: 'asc' },
        take: 500,
      }),
      this.db.itemCuenta.groupBy({
        by: ['producto_id'],
        where: {
          sucursal_id: sucursalId,
          estado: 'ACTIVO',
          tipo: 'PRODUCTO',
          producto_id: { not: null },
          agregado_en: { gte: desdeVentas },
        },
        _sum: { cantidad: true },
      }),
    ]);

    const ventasPorProducto = new Map<string, number>();
    for (const v of vendidos) {
      if (v.producto_id) {
        ventasPorProducto.set(v.producto_id, Number(v._sum.cantidad ?? 0));
      }
    }
    return { productos, ventasPorProducto };
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesMerma {
  return {
    buscarProductoConReceta(productoId) {
      return tx.producto.findFirst({
        where: { id: productoId, sucursal_id: sucursalId, eliminado_en: null },
        select: seleccionProductoMerma,
      });
    },
    bloquearProductos(ids) {
      return bloquearProductosTx(tx, sucursalId, ids);
    },
    leerProductoBloqueado(productoId) {
      return leerProductoBloqueado(tx, sucursalId, productoId);
    },
    fijarSaldo(productoId, stock, costo) {
      return fijarSaldoTx(tx, sucursalId, productoId, stock, costo);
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
  };
}
