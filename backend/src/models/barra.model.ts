import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { EstadoBarra, Prisma } from '../generated/prisma/client.js';

const seleccionItemBarra = {
  id: true,
  cuenta_id: true,
  producto_id: true,
  descripcion: true,
  cantidad: true,
  estado_barra: true,
  agregado_en: true,
  listo_en: true,
  entregado_en: true,
  producto: { select: { imagen: { select: { ruta: true } } } },
  agregado_por: { select: { persona: { select: { nombres: true, apellidos: true } } } },
  cuenta: {
    select: {
      id: true,
      numero: true,
      origen: true,
      observacion: true,
      mesa: { select: { nombre: true } },
    },
  },
} satisfies Prisma.ItemCuentaSelect;

export type ItemBarraFila = Prisma.ItemCuentaGetPayload<{ select: typeof seleccionItemBarra }>;

const filtroActivos = (sucursalId: string, desdeEntregados: Date): Prisma.ItemCuentaWhereInput => ({
  sucursal_id: sucursalId,
  estado: 'ACTIVO',
  estado_barra: { not: null },
  OR: [
    { estado_barra: { in: ['PENDIENTE', 'LISTO'] } },
    { estado_barra: 'ENTREGADO', entregado_en: { gte: desdeEntregados } },
  ],
});

export interface BarraOperaciones {
  listarActivos(sucursalId: string, desdeEntregados: Date): Promise<ItemBarraFila[]>;
  bloquearItem(sucursalId: string, itemId: string): Promise<ItemBarraFila | null>;
  actualizarEstado(
    sucursalId: string,
    itemId: string,
    datos: Prisma.ItemCuentaUncheckedUpdateInput,
  ): Promise<boolean>;
  pendientesDeCuenta(sucursalId: string, cuentaId: string): Promise<string[]>;
}

@Injectable()
export class BarraModel {
  constructor(private readonly db: PrismaService) {}

  listarActivos(sucursalId: string, desdeEntregados: Date): Promise<ItemBarraFila[]> {
    return this.db.itemCuenta.findMany({
      where: filtroActivos(sucursalId, desdeEntregados),
      select: seleccionItemBarra,
      orderBy: [{ agregado_en: 'asc' }],
    });
  }

  transaccion<T>(sucursalId: string, fn: (op: BarraOperaciones) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)));
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): BarraOperaciones {
  return {
    listarActivos: (s, d) =>
      tx.itemCuenta.findMany({
        where: filtroActivos(s, d),
        select: seleccionItemBarra,
        orderBy: [{ agregado_en: 'asc' }],
      }),
    bloquearItem: (s, itemId) =>
      tx.itemCuenta.findFirst({
        where: { id: itemId, sucursal_id: s, estado: 'ACTIVO' },
        select: seleccionItemBarra,
      }),
    actualizarEstado: (s, itemId, datos) =>
      tx.itemCuenta
        .updateMany({ where: { id: itemId, sucursal_id: s, estado: 'ACTIVO' }, data: datos })
        .then((x) => x.count > 0),
    pendientesDeCuenta: (s, cuentaId) =>
      tx.itemCuenta
        .findMany({
          where: { sucursal_id: s, cuenta_id: cuentaId, estado: 'ACTIVO', estado_barra: 'PENDIENTE' },
          select: { id: true },
        })
        .then((f) => f.map((x) => x.id)),
  };
}

export type { EstadoBarra };