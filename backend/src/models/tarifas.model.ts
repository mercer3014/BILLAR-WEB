import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const MESAS_EN_SERVICIO = { eliminado_en: null, estado_fisico: { not: 'INACTIVA' } } satisfies Prisma.MesaWhereInput;

const seleccionTarifa = {
  id: true,
  nombre: true,
  modalidad: true,
  minutos_bloque: true,
  minutos_tolerancia: true,
  minutos_minimo: true,
  redondeo: true,
  precio_paquete: true,
  minutos_paquete: true,
  estado: true,
  version: true,
  franjas: {
    select: { nombre: true, dias_semana: true, hora_inicio: true, hora_fin: true, precio_hora: true },
    orderBy: [{ hora_inicio: 'asc' }, { nombre: 'asc' }],
  },
  _count: { select: { mesas: { where: MESAS_EN_SERVICIO } } },
} satisfies Prisma.TarifaSelect;

export type TarifaFila = Prisma.TarifaGetPayload<{ select: typeof seleccionTarifa }>;

export type DatosTarifaFila = Pick<
  Prisma.TarifaUncheckedCreateInput,
  | 'nombre'
  | 'modalidad'
  | 'minutos_bloque'
  | 'minutos_tolerancia'
  | 'minutos_minimo'
  | 'redondeo'
  | 'precio_paquete'
  | 'minutos_paquete'
>;

export type DatosFranjaFila = Pick<
  Prisma.TarifaFranjaCreateManyInput,
  'nombre' | 'dias_semana' | 'hora_inicio' | 'hora_fin' | 'precio_hora'
>;

/** Tarifas y franjas de la sucursal. Las partidas en curso guardan su propia copia de la tarifa. */
@Injectable()
export class TarifasModel {
  constructor(private readonly db: PrismaService) {}

  listar(sucursalId: string): Promise<TarifaFila[]> {
    return this.db.tarifa.findMany({
      where: { sucursal_id: sucursalId },
      select: seleccionTarifa,
      orderBy: [{ estado: 'asc' }, { nombre: 'asc' }],
    });
  }

  buscar(sucursalId: string, id: string): Promise<TarifaFila | null> {
    return this.db.tarifa.findFirst({ where: { id, sucursal_id: sucursalId }, select: seleccionTarifa });
  }

  async crear(sucursalId: string, datos: DatosTarifaFila, franjas: DatosFranjaFila[]): Promise<string> {
    const tarifa = await this.db.tarifa.create({
      data: { ...datos, sucursal_id: sucursalId, franjas: { createMany: { data: franjas } } },
      select: { id: true },
    });
    return tarifa.id;
  }

  /** Reemplaza los datos y las franjas si la versión coincide. Devuelve false si otro la cambió antes. */
  actualizar(
    sucursalId: string,
    id: string,
    version: number,
    datos: DatosTarifaFila,
    franjas: DatosFranjaFila[],
  ): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      const r = await tx.tarifa.updateMany({
        where: { id, sucursal_id: sucursalId, version },
        data: { ...datos, version: { increment: 1 } },
      });
      if (r.count === 0) return false;
      await tx.tarifaFranja.deleteMany({ where: { tarifa_id: id } });
      if (franjas.length > 0) {
        await tx.tarifaFranja.createMany({ data: franjas.map((f) => ({ ...f, tarifa_id: id })) });
      }
      return true;
    });
  }

  async cambiarEstado(
    sucursalId: string,
    id: string,
    version: number,
    estado: 'ACTIVO' | 'INACTIVO',
  ): Promise<boolean> {
    const r = await this.db.tarifa.updateMany({
      where: { id, sucursal_id: sucursalId, version },
      data: { estado, version: { increment: 1 } },
    });
    return r.count > 0;
  }
}
