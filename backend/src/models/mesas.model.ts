import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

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

/** Lo que tiene pendiente (y lo que ya registró) una mesa en este momento. */
export interface OcupacionMesa {
  cuentaAbierta: boolean;
  partidaEnCurso: boolean;
  /** Alguna partida registrada alguna vez. */
  tieneHistorial: boolean;
}

/** Escrituras disponibles mientras la fila de la mesa está bloqueada. */
export interface OperacionesMesaBloqueada {
  /** Devuelve false si la versión ya no coincide. */
  actualizarConVersion(version: number, data: Prisma.MesaUncheckedUpdateInput): Promise<boolean>;
  eliminarLogico(): Promise<void>;
}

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

  /** Una zona desactivada no admite mesas. */
  existeZona(sucursalId: string, zonaId: string): Promise<boolean> {
    return this.db.zona
      .count({ where: { id: zonaId, sucursal_id: sucursalId, estado: 'ACTIVO', eliminado_en: null } })
      .then((n) => n > 0);
  }

  existeTarifa(sucursalId: string, tarifaId: string): Promise<boolean> {
    return this.db.tarifa.count({ where: { id: tarifaId, sucursal_id: sucursalId } }).then((n) => n > 0);
  }

  /** Solo tipos activos: uno desactivado ya no se asigna a mesas (las que lo tienen siguen igual). */
  existeTipoMesa(organizacionId: string, tipoMesaId: string): Promise<boolean> {
    return this.db.tipoMesa
      .count({ where: { id: tipoMesaId, organizacion_id: organizacionId, estado: 'ACTIVO' } })
      .then((n) => n > 0);
  }

  existeImagen(organizacionId: string, imagenId: string): Promise<boolean> {
    return this.db.archivo
      .count({ where: { id: imagenId, organizacion_id: organizacionId } })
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

  /**
   * Ejecuta `fn` en una transacción con la fila de la mesa bloqueada (`FOR UPDATE`).
   * Una cuenta o partida nueva sobre esta mesa debe tomar un candado sobre la misma fila
   * (clave foránea), así que espera a que termine: la comprobación y la escritura son atómicas.
   */
  conMesaBloqueada<T>(
    sucursalId: string,
    id: string,
    fn: (ocupacion: OcupacionMesa, operaciones: OperacionesMesaBloqueada) => Promise<T>,
  ): Promise<T> {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM mesa WHERE id = ${id}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      const cuentas = await tx.cuenta.count({
        where: {
          sucursal_id: sucursalId,
          estado: 'ABIERTA',
          // Una cuenta reabierta sin mesa conserva su partida terminada: esa ya no la ocupa
          OR: [{ mesa_id: id }, { sesiones_mesa: { some: { mesa_id: id, estado: { in: ['EN_JUEGO', 'PAUSADA'] } } } }],
        },
      });
      const partidas = await tx.sesionMesa.count({
        where: { sucursal_id: sucursalId, mesa_id: id, estado: { in: ['EN_JUEGO', 'PAUSADA'] } },
      });
      const historial = await tx.sesionMesa.count({ where: { sucursal_id: sucursalId, mesa_id: id } });

      return fn(
        { cuentaAbierta: cuentas > 0, partidaEnCurso: partidas > 0, tieneHistorial: historial > 0 },
        {
          actualizarConVersion: async (version, data) => {
            const r = await tx.mesa.updateMany({
              where: { id, sucursal_id: sucursalId, version, eliminado_en: null },
              data: { ...data, version: { increment: 1 } },
            });
            return r.count > 0;
          },
          eliminarLogico: async () => {
            await tx.mesa.updateMany({ where: { id, sucursal_id: sucursalId }, data: { eliminado_en: new Date() } });
          },
        },
      );
    });
  }

  async ordenar(sucursalId: string, orden: { id: string; orden: number }[]): Promise<void> {
    await this.db.$transaction(
      orden.map((o) =>
        this.db.mesa.updateMany({ where: { id: o.id, sucursal_id: sucursalId }, data: { orden: o.orden } }),
      ),
    );
  }
}
