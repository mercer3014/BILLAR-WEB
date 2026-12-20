import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionEntrada = {
  id: true,
  fecha: true,
  modulo: true,
  accion: true,
  entidad: true,
  entidad_id: true,
  descripcion: true,
  datos_antes: true,
  datos_despues: true,
  ip: true,
  agente_usuario: true,
  sucursal: { select: { nombre: true } },
  usuario: { select: { id: true, persona: { select: { nombres: true, apellidos: true } } } },
} satisfies Prisma.BitacoraSelect;

export type BitacoraEntradaFila = Prisma.BitacoraGetPayload<{ select: typeof seleccionEntrada }>;

export interface FiltrosBitacoraDatos {
  organizacionId: string;
  soloSucursalId: string | null;
  usuarioId?: string;
  modulo?: string;
  accion?: string;
  entidad?: string;
  buscar?: string;
  fechaDesde?: Date;
  fechaHastaExclusiva?: Date;
  pagina: number;
  porPagina: number;
}

export interface DatosRegistroBitacora {
  organizacion_id: string;
  sucursal_id?: string | null;
  usuario_id?: string | null;
  sesion_id?: string | null;
  dispositivo_id?: string | null;
  modulo: string;
  accion: string;
  entidad?: string | null;
  entidad_id?: string | null;
  descripcion?: string | null;
  datos_antes?: Prisma.InputJsonValue | null;
  datos_despues?: Prisma.InputJsonValue | null;
  ip?: string | null;
  agente_usuario?: string | null;
}

/** Capa de datos de la bitácora: solo inserta y consulta (nunca modifica ni borra). */
@Injectable()
export class BitacoraModel {
  constructor(private readonly db: PrismaService) {}

  async insertar(d: DatosRegistroBitacora): Promise<void> {
    await this.db.bitacora.create({
      data: {
        ...d,
        datos_antes: d.datos_antes ?? undefined,
        datos_despues: d.datos_despues ?? undefined,
      },
    });
  }

  private whereConsulta(f: FiltrosBitacoraDatos): Prisma.BitacoraWhereInput {
    return {
      organizacion_id: f.organizacionId,
      ...(f.soloSucursalId ? { sucursal_id: f.soloSucursalId } : {}),
      ...(f.usuarioId ? { usuario_id: f.usuarioId } : {}),
      ...(f.modulo ? { modulo: f.modulo } : {}),
      ...(f.accion ? { accion: f.accion } : {}),
      ...(f.entidad ? { entidad: f.entidad } : {}),
      ...(f.buscar ? { descripcion: { contains: f.buscar, mode: 'insensitive' as const } } : {}),
      ...(f.fechaDesde || f.fechaHastaExclusiva
        ? {
            fecha: {
              ...(f.fechaDesde ? { gte: f.fechaDesde } : {}),
              ...(f.fechaHastaExclusiva ? { lt: f.fechaHastaExclusiva } : {}),
            },
          }
        : {}),
    };
  }

  listarPaginado(f: FiltrosBitacoraDatos): Promise<{ filas: BitacoraEntradaFila[]; total: number }> {
    const where = this.whereConsulta(f);
    const orden = { fecha: 'desc' as const };
    const omitir = (f.pagina - 1) * f.porPagina;
    return this.db.$transaction([
      this.db.bitacora.findMany({
        where,
        select: seleccionEntrada,
        orderBy: orden,
        skip: omitir,
        take: f.porPagina,
      }),
      this.db.bitacora.count({ where }),
    ]).then(([filas, total]) => ({ filas, total }));
  }

  async opciones(f: Omit<FiltrosBitacoraDatos, 'pagina' | 'porPagina' | 'usuarioId' | 'modulo' | 'accion' | 'entidad' | 'buscar'>): Promise<{
    usuarios: Array<{ id: string; nombre: string }>;
    modulos: string[];
    acciones: string[];
    entidades: string[];
  }> {
    const base = { ...f, pagina: 1, porPagina: 1 };
    const where = this.whereConsulta(base);
    const [gruposModulo, gruposAccion, gruposEntidad, filasUsuario] = await Promise.all([
      this.db.bitacora.groupBy({ by: ['modulo'], where, orderBy: { modulo: 'asc' } }),
      this.db.bitacora.groupBy({ by: ['accion'], where, orderBy: { accion: 'asc' } }),
      this.db.bitacora.groupBy({
        by: ['entidad'],
        where: { ...where, entidad: { not: null } },
        orderBy: { entidad: 'asc' },
      }),
      this.db.bitacora.findMany({
        where: { ...where, usuario_id: { not: null } },
        distinct: ['usuario_id'],
        select: { usuario: { select: { id: true, persona: { select: { nombres: true, apellidos: true } } } } },
      }),
    ]);
    return {
      usuarios: filasUsuario
        .map((fila) => {
          const u = fila.usuario;
          if (!u) return null;
          const nombre = [u.persona.nombres, u.persona.apellidos].filter(Boolean).join(' ').trim();
          return { id: u.id, nombre: nombre || u.id };
        })
        .filter((u): u is { id: string; nombre: string } => u !== null)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      modulos: gruposModulo.map((g) => g.modulo),
      acciones: gruposAccion.map((g) => g.accion),
      entidades: gruposEntidad.map((g) => g.entidad).filter((e): e is string => e !== null),
    };
  }
}
