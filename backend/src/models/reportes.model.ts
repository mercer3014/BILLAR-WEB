import { Injectable } from '@nestjs/common';
import { NoEncontrado } from '../errors/error-negocio.js';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

const seleccionPagoReporte = {
  id: true,
  cuenta_id: true,
  monto: true,
  estado: true,
  metodo_pago: { select: { codigo: true, nombre: true, afecta_efectivo: true, orden: true } },
} satisfies Prisma.PagoSelect;

export type PagoReporteFila = Prisma.PagoGetPayload<{ select: typeof seleccionPagoReporte }>;

export interface RangoJornada {
  sucursalIds: string[];
  desde: Date;
  hasta: Date;
}

/**
 * Cuentas que cuentan como venta: cobradas y fiadas (el fiado es venta a crédito: la mercadería
 * ya salió). Las abiertas todavía no se venden y las anuladas nunca.
 */
const ESTADOS_VENDIDOS: ('COBRADA' | 'CREDITO')[] = ['COBRADA', 'CREDITO'];

function whereJornada({ sucursalIds, desde, hasta }: RangoJornada): Prisma.JornadaWhereInput {
  return {
    sucursal_id: { in: sucursalIds },
    fecha_operativa: { gte: desde, lte: hasta },
  };
}

/** CAPA MODEL: consultas de solo lectura para reportes agregados. */
@Injectable()
export class ReportesModel {
  constructor(private readonly db: PrismaService) {}

  async idsSucursalesOrganizacion(organizacionId: string): Promise<string[]> {
    const filas = await this.db.sucursal.findMany({
      where: { organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      select: { id: true },
    });
    return filas.map((f) => f.id);
  }

  async exigirSucursalOrganizacion(organizacionId: string, sucursalId: string): Promise<{ id: string; nombre: string }> {
    const s = await this.db.sucursal.findFirst({
      where: { id: sucursalId, organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      select: { id: true, nombre: true },
    });
    if (!s) throw new NoEncontrado('La sucursal');
    return s;
  }

  async nombresSucursales(ids: string[]): Promise<{ id: string; nombre: string }[]> {
    return this.db.sucursal.findMany({
      where: { id: { in: ids } },
      select: { id: true, nombre: true },
      orderBy: { nombre: 'asc' },
    });
  }

  async zonaHorariaSucursal(sucursalId: string): Promise<string> {
    const suc = await this.db.sucursal.findFirst({
      where: { id: sucursalId },
      select: { zona_horaria: true },
    });
    return suc?.zona_horaria ?? 'America/La_Paz';
  }

  pagosPorJornada(r: RangoJornada): Promise<PagoReporteFila[]> {
    return this.db.pago.findMany({
      where: {
        anulado_en: null,
        estado: { in: ['CONFIRMADO', 'PENDIENTE'] },
        jornada: whereJornada(r),
      },
      select: seleccionPagoReporte,
    });
  }

  async totalesItems(r: RangoJornada): Promise<{ tiempo: Prisma.Decimal; consumo: Prisma.Decimal }> {
    const filas = await this.db.itemCuenta.groupBy({
      by: ['tipo'],
      where: {
        estado: 'ACTIVO',
        sucursal_id: { in: r.sucursalIds },
        cuenta: { estado: { in: ESTADOS_VENDIDOS }, jornada: whereJornada(r) },
      },
      _sum: { subtotal: true },
    });
    let tiempo = new Prisma.Decimal(0);
    let consumo = new Prisma.Decimal(0);
    for (const f of filas) {
      const suma = f._sum.subtotal ?? new Prisma.Decimal(0);
      if (f.tipo === 'TIEMPO') tiempo = tiempo.plus(suma);
      else consumo = consumo.plus(suma);
    }
    return { tiempo, consumo };
  }

  async totalDescuentos(r: RangoJornada): Promise<Prisma.Decimal> {
    const rango = await this.db.descuento.aggregate({
      where: {
        cuenta: { estado: { in: ESTADOS_VENDIDOS }, jornada: whereJornada(r) },
      },
      _sum: { monto: true },
    });
    return rango._sum.monto ?? new Prisma.Decimal(0);
  }

  async cuentasAnuladas(r: RangoJornada): Promise<{ cantidad: number; monto: Prisma.Decimal }> {
    const filas = await this.db.cuenta.findMany({
      where: {
        estado: 'ANULADA',
        sucursal_id: { in: r.sucursalIds },
        jornada: whereJornada(r),
      },
      select: { total: true },
    });
    const monto = filas.reduce((s, c) => s.plus(c.total), new Prisma.Decimal(0));
    return { cantidad: filas.length, monto };
  }

  sesionesMesas(r: RangoJornada) {
    return this.db.sesionMesa.findMany({
      where: {
        estado: { not: 'ANULADA' },
        sucursal_id: { in: r.sucursalIds },
        cuenta: { estado: { in: ESTADOS_VENDIDOS }, jornada: whereJornada(r) },
      },
      select: {
        id: true,
        inicia_en: true,
        termina_en: true,
        minutos_jugados: true,
        monto_tiempo: true,
        sucursal: { select: { zona_horaria: true } },
        mesa: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            tipo_mesa: { select: { nombre: true } },
          },
        },
      },
    });
  }

  itemsProductosVendidos(r: RangoJornada) {
    return this.db.itemCuenta.findMany({
      where: {
        estado: 'ACTIVO',
        tipo: 'PRODUCTO',
        producto_id: { not: null },
        sucursal_id: { in: r.sucursalIds },
        cuenta: { estado: { in: ESTADOS_VENDIDOS }, jornada: whereJornada(r) },
      },
      select: {
        producto_id: true,
        cantidad: true,
        subtotal: true,
        costo_unitario: true,
        producto: { select: { id: true, codigo: true, nombre: true } },
      },
    });
  }

  stockValorizado(sucursalIds: string[]) {
    return this.db.producto.findMany({
      where: {
        sucursal_id: { in: sucursalIds },
        estado: 'ACTIVO',
        eliminado_en: null,
        controla_stock: true,
      },
      select: {
        id: true,
        codigo: true,
        nombre: true,
        stock_actual: true,
        costo_promedio: true,
      },
      orderBy: { nombre: 'asc' },
      take: 500,
    });
  }

  turnosCerrados(r: RangoJornada) {
    return this.db.turnoCaja.findMany({
      where: {
        estado: { in: ['CERRADO', 'CERRADO_CON_DIFERENCIA'] },
        sucursal_id: { in: r.sucursalIds },
        jornada: whereJornada(r),
      },
      select: {
        id: true,
        numero: true,
        sucursal: { select: { nombre: true } },
        cajero: { select: { persona: { select: { nombres: true, apellidos: true } } } },
        jornada: { select: { fecha_operativa: true } },
        arqueos: {
          where: { tipo: 'CIERRE_TURNO' },
          orderBy: { version: 'desc' },
          take: 1,
          select: { diferencia: true, estado: true, dentro_tolerancia: true },
        },
        movimientos: {
          where: { tipo: 'SANGRIA_SALIDA', estado: 'REGISTRADO' },
          select: { monto: true },
        },
      },
      orderBy: [{ jornada: { fecha_operativa: 'desc' } }, { numero: 'desc' }],
      take: 200,
    });
  }

  mermasEnRango(r: RangoJornada, desdeFecha: Date, hastaFechaExclusiva: Date) {
    return this.db.movimientoInventario.findMany({
      where: {
        sucursal_id: { in: r.sucursalIds },
        tipo: { in: ['MERMA', 'CONSUMO_INTERNO'] },
        cantidad: { lt: 0 },
        OR: [
          { turno: { jornada: whereJornada(r) } },
          {
            turno_id: null,
            fecha: { gte: desdeFecha, lt: hastaFechaExclusiva },
          },
        ],
      },
      select: {
        id: true,
        tipo: true,
        clase_ajuste: true,
        cantidad: true,
        costo_unitario: true,
        motivo: true,
        producto: { select: { id: true, codigo: true, nombre: true } },
      },
    });
  }
}