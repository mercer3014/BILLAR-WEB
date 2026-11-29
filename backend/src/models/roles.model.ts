import { Injectable } from '@nestjs/common';
import { PERMISOS } from '@taco/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const CODIGOS_CATALOGO: string[] = PERMISOS.map((p) => p.codigo);

const seleccionRol = {
  id: true,
  nombre: true,
  descripcion: true,
  es_sistema: true,
  estado: true,
  permisos: { select: { valor: true, permiso: { select: { codigo: true } } } },
  asignaciones: { select: { sucursal_id: true } },
} satisfies Prisma.RolSelect;

export type RolFila = Prisma.RolGetPayload<{ select: typeof seleccionRol }>;

export interface PermisoConValor {
  permiso_id: string;
  valor: string;
}

/** Roles de la organización y sus permisos. */
@Injectable()
export class RolesModel {
  constructor(private readonly db: PrismaService) {}

  listar(organizacionId: string): Promise<RolFila[]> {
    return this.db.rol.findMany({
      where: { organizacion_id: organizacionId },
      select: seleccionRol,
      orderBy: [{ es_sistema: 'desc' }, { nombre: 'asc' }],
    });
  }

  buscar(organizacionId: string, id: string): Promise<RolFila | null> {
    return this.db.rol.findFirst({ where: { id, organizacion_id: organizacionId }, select: seleccionRol });
  }

  /** Rol que tiene este usuario en la sucursal, si tiene acceso. */
  async rolDeUsuario(usuarioId: string, sucursalId: string): Promise<string | null> {
    const fila = await this.db.usuarioSucursal.findFirst({
      where: { usuario_id: usuarioId, sucursal_id: sucursalId },
      select: { rol_id: true },
    });
    return fila?.rol_id ?? null;
  }

  /** código → id de la tabla `permiso` (la llena la semilla). */
  async idsPermisos(): Promise<Map<string, string>> {
    const filas = await this.db.permiso.findMany({ select: { id: true, codigo: true } });
    return new Map(filas.map((p) => [p.codigo, p.id]));
  }

  async crear(
    organizacionId: string,
    datos: { nombre: string; descripcion: string | null },
    permisos: PermisoConValor[],
  ): Promise<string> {
    const rol = await this.db.rol.create({
      data: { ...datos, organizacion_id: organizacionId, permisos: { createMany: { data: permisos } } },
      select: { id: true },
    });
    return rol.id;
  }

  async actualizar(
    organizacionId: string,
    id: string,
    datos: { nombre: string; descripcion: string | null },
    permisos: PermisoConValor[],
  ): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const r = await tx.rol.updateMany({ where: { id, organizacion_id: organizacionId }, data: datos });
      if (r.count === 0) return;
      // Solo se reemplazan los permisos que esta versión conoce; los demás se conservan
      await tx.rolPermiso.deleteMany({ where: { rol_id: id, permiso: { codigo: { in: CODIGOS_CATALOGO } } } });
      if (permisos.length > 0) {
        await tx.rolPermiso.createMany({ data: permisos.map((p) => ({ ...p, rol_id: id })) });
      }
    });
  }

  /** Una sola sentencia: nunca borra un rol del sistema ni uno asignado. Devuelve false si no borró. */
  async eliminar(organizacionId: string, id: string): Promise<boolean> {
    const r = await this.db.rol.deleteMany({
      where: { id, organizacion_id: organizacionId, es_sistema: false, asignaciones: { none: {} } },
    });
    return r.count > 0;
  }
}
