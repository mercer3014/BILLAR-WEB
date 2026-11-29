import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionZona = {
  id: true,
  nombre: true,
  orden: true,
  estado: true,
  _count: { select: { mesas: { where: { eliminado_en: null } } } },
} satisfies Prisma.ZonaSelect;

export type ZonaFila = Prisma.ZonaGetPayload<{ select: typeof seleccionZona }>;

export interface TipoMesaFila {
  id: string;
  codigo: string;
  nombre: string;
  cobra_tiempo: boolean;
}

/** Zonas de la sucursal y tipos de mesa de la organización. */
@Injectable()
export class ZonasModel {
  constructor(private readonly db: PrismaService) {}

  listar(sucursalId: string): Promise<ZonaFila[]> {
    return this.db.zona.findMany({
      where: { sucursal_id: sucursalId, eliminado_en: null },
      select: seleccionZona,
      orderBy: [{ orden: 'asc' }, { nombre: 'asc' }],
    });
  }

  buscar(sucursalId: string, id: string): Promise<ZonaFila | null> {
    return this.db.zona.findFirst({
      where: { id, sucursal_id: sucursalId, eliminado_en: null },
      select: seleccionZona,
    });
  }

  crear(sucursalId: string, nombre: string, orden: number): Promise<ZonaFila> {
    return this.db.zona.create({ data: { sucursal_id: sucursalId, nombre, orden }, select: seleccionZona });
  }

  async renombrar(sucursalId: string, id: string, nombre: string): Promise<void> {
    await this.db.zona.updateMany({ where: { id, sucursal_id: sucursalId, eliminado_en: null }, data: { nombre } });
  }

  async activar(sucursalId: string, id: string): Promise<void> {
    await this.db.zona.updateMany({ where: { id, sucursal_id: sucursalId }, data: { estado: 'ACTIVO' } });
  }

  /** Una sola sentencia: solo desactiva si en ese momento no tiene mesas. Devuelve false si las tiene. */
  async desactivarSiNoTieneMesas(sucursalId: string, id: string): Promise<boolean> {
    const r = await this.db.zona.updateMany({
      where: { id, sucursal_id: sucursalId, mesas: { none: { eliminado_en: null } } },
      data: { estado: 'INACTIVO' },
    });
    return r.count > 0;
  }

  async ordenar(sucursalId: string, orden: Array<{ id: string; orden: number }>): Promise<void> {
    await this.db.$transaction(
      orden.map((o) =>
        this.db.zona.updateMany({ where: { id: o.id, sucursal_id: sucursalId }, data: { orden: o.orden } }),
      ),
    );
  }

  listarTiposMesa(organizacionId: string): Promise<TipoMesaFila[]> {
    return this.db.tipoMesa.findMany({
      where: { organizacion_id: organizacionId, estado: 'ACTIVO' },
      select: { id: true, codigo: true, nombre: true, cobra_tiempo: true },
      orderBy: { nombre: 'asc' },
    });
  }
}
