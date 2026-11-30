import type { Prisma, TipoMovimientoInventario } from '../generated/prisma/client.js';

/** Producto tomado con `FOR UPDATE` para mover su stock sin que otra transacción lo pise. */
export interface ProductoBloqueado {
  id: string;
  nombre: string;
  tipo: 'SIMPLE' | 'COMBO' | 'PREPARADO' | 'SERVICIO';
  controla_stock: boolean;
  estado: 'ACTIVO' | 'INACTIVO';
  stock_actual: Prisma.Decimal;
  costo_promedio: Prisma.Decimal;
}

const seleccionBloqueado = {
  id: true,
  nombre: true,
  tipo: true,
  controla_stock: true,
  estado: true,
  stock_actual: true,
  costo_promedio: true,
} satisfies Prisma.ProductoSelect;

export async function bloquearProductosTx(
  tx: Prisma.TransactionClient,
  sucursalId: string,
  ids: readonly string[],
): Promise<void> {
  const ordenados = [...new Set(ids)].sort();
  for (const id of ordenados) {
    await tx.$queryRaw`
      SELECT id FROM producto WHERE id = ${id}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
    `;
  }
}

export async function leerProductoBloqueado(
  tx: Prisma.TransactionClient,
  sucursalId: string,
  productoId: string,
): Promise<ProductoBloqueado | null> {
  await tx.$queryRaw`
    SELECT id FROM producto WHERE id = ${productoId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
  `;
  const fila = await tx.producto.findFirst({
    where: { id: productoId, sucursal_id: sucursalId, eliminado_en: null },
    select: seleccionBloqueado,
  });
  return fila;
}

/** Cambia saldo y costo. No toca `version`: esa es del formulario, no de cada venta. */
export async function fijarSaldoTx(
  tx: Prisma.TransactionClient,
  sucursalId: string,
  productoId: string,
  stock: Prisma.Decimal,
  costo: Prisma.Decimal,
): Promise<void> {
  await tx.producto.updateMany({
    where: { id: productoId, sucursal_id: sucursalId },
    data: { stock_actual: stock, costo_promedio: costo },
  });
}

export async function movimientoTx(
  tx: Prisma.TransactionClient,
  sucursalId: string,
  datos: {
    producto_id: string;
    tipo: TipoMovimientoInventario;
    clase_ajuste?: string | null;
    turno_id?: string | null;
    cantidad: Prisma.Decimal;
    costo_unitario: Prisma.Decimal;
    saldo_resultante: Prisma.Decimal;
    referencia_tipo?: string;
    referencia_id?: string;
    motivo?: string;
    usuario_id: string;
    fecha: Date;
  },
): Promise<{ id: string }> {
  return tx.movimientoInventario.create({
    data: {
      sucursal_id: sucursalId,
      producto_id: datos.producto_id,
      tipo: datos.tipo,
      clase_ajuste: datos.clase_ajuste ?? null,
      turno_id: datos.turno_id ?? null,
      cantidad: datos.cantidad,
      costo_unitario: datos.costo_unitario,
      saldo_resultante: datos.saldo_resultante,
      referencia_tipo: datos.referencia_tipo ?? null,
      referencia_id: datos.referencia_id ?? null,
      motivo: datos.motivo?.slice(0, 200) ?? null,
      usuario_id: datos.usuario_id,
      fecha: datos.fecha,
    },
    select: { id: true },
  });
}
