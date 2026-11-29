import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';

const seleccionMesa = {
  id: true,
  codigo: true,
  nombre: true,
  descripcion: true,
  capacidad: true,
  color_insignia: true,
  recorte_imagen: true,
  orden: true,
  plano_x: true,
  plano_y: true,
  estado_fisico: true,
  version: true,
  imagen_id: true,
  zona: { select: { id: true, nombre: true } },
  tipo_mesa: { select: { id: true, codigo: true, nombre: true, cobra_tiempo: true } },
  tarifa: { select: { id: true, nombre: true } },
} satisfies Prisma.MesaSelect;

export type MesaFila = Prisma.MesaGetPayload<{ select: typeof seleccionMesa }>;

/**
 * CAPA MODEL: solo acceso a datos. Sin reglas de negocio, sin HTTP.
 * Toda consulta recibe `sucursalId` y filtra por él (aislamiento entre sucursales).
 */
@Injectable()
export class MesasModel {
  constructor(private readonly db: PrismaService) {}

  listar(sucursalId: string): Promise<MesaFila[]> {
    return this.db.mesa.findMany({
      where: { sucursal_id: sucursalId, eliminado_en: null },
      select: seleccionMesa,
      orderBy: [{ orden: 'asc' }, { codigo: 'asc' }],
    });
  }

  buscarPorId(sucursalId: string, id: string): Promise<MesaFila | null> {
    return this.db.mesa.findFirst({
      where: { id, sucursal_id: sucursalId, eliminado_en: null },
      select: seleccionMesa,
    });
  }

  existeCodigo(sucursalId: string, codigo: string, excluirId?: string): Promise<boolean> {
    return this.db.mesa
      .count({ where: { sucursal_id: sucursalId, codigo, eliminado_en: null, ...(excluirId ? { NOT: { id: excluirId } } : {}) } })
      .then((n) => n > 0);
  }

  crear(data: Prisma.MesaUncheckedCreateInput): Promise<MesaFila> {
    return this.db.mesa.create({ data, select: seleccionMesa });
  }

  /** Actualiza solo si la versión coincide. Devuelve null si otro usuario la cambió antes. */
  async actualizarConVersion(
    sucursalId: string,
    id: string,
    version: number,
    data: Prisma.MesaUncheckedUpdateInput,
  ): Promise<MesaFila | null> {
    const r = await this.db.mesa.updateMany({
      where: { id, sucursal_id: sucursalId, version, eliminado_en: null },
      data: { ...data, version: { increment: 1 } },
    });
    return r.count === 0 ? null : this.buscarPorId(sucursalId, id);
  }

  async ordenar(sucursalId: string, orden: { id: string; orden: number }[]): Promise<void> {
    await this.db.$transaction(
      orden.map((o) =>
        this.db.mesa.updateMany({ where: { id: o.id, sucursal_id: sucursalId }, data: { orden: o.orden } }),
      ),
    );
  }

  tieneHistorial(id: string): Promise<boolean> {
    return this.db.sesionMesa.count({ where: { mesa_id: id } }).then((n) => n > 0);
  }

  async eliminarLogico(sucursalId: string, id: string): Promise<void> {
    await this.db.mesa.updateMany({ where: { id, sucursal_id: sucursalId }, data: { eliminado_en: new Date() } });
  }
}
