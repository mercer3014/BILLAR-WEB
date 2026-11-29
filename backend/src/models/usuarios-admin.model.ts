import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { EstadoRegistro, Prisma } from '../generated/prisma/client.js';

const seleccionUsuario = {
  id: true,
  correo: true,
  hash_contrasena: true,
  es_propietario: true,
  estado: true,
  debe_cambiar_clave: true,
  bloqueado_hasta: true,
  bloqueo_permanente: true,
  ultimo_ingreso_en: true,
  persona: { select: { nombres: true, apellidos: true } },
  sucursales: {
    select: {
      sucursal_id: true,
      estado: true,
      hash_pin: true,
      nivel_bloqueo_pin: true,
      pin_bloqueado_hasta: true,
      rol: {
        select: {
          id: true,
          nombre: true,
          es_sistema: true,
          estado: true,
          permisos: { select: { valor: true, permiso: { select: { codigo: true } } } },
        },
      },
    },
  },
} satisfies Prisma.UsuarioSelect;

export type UsuarioAdminFila = Prisma.UsuarioGetPayload<{ select: typeof seleccionUsuario }>;

export interface DatosUsuarioNuevo {
  organizacionId: string;
  sucursalId: string;
  nombres: string;
  apellidos: string | null;
  correo: string | null;
  hashContrasena: string | null;
  debeCambiarClave: boolean;
  rolId: string;
  hashPin: string | null;
}

/** Escrituras que pueden dejar a la organización sin propietario: van con la organización bloqueada. */
export interface OperacionesUsuarios {
  hayOtroPropietario(excluirUsuarioId: string): Promise<boolean>;
  guardarEstado(usuarioId: string, estado: EstadoRegistro): Promise<void>;
  guardarAsignacion(usuarioId: string, sucursalId: string, rolId: string, estado: EstadoRegistro): Promise<void>;
}

/** Acceso a usuarios para su administración. Toda consulta se limita a la organización. */
@Injectable()
export class UsuariosAdminModel {
  constructor(private readonly db: PrismaService) {}

  /** Con `soloSucursalId`, solo quienes tienen (o tuvieron) acceso a esa sucursal. */
  listar(organizacionId: string, soloSucursalId: string | null): Promise<UsuarioAdminFila[]> {
    return this.db.usuario.findMany({
      where: {
        organizacion_id: organizacionId,
        eliminado_en: null,
        ...(soloSucursalId ? { sucursales: { some: { sucursal_id: soloSucursalId } } } : {}),
      },
      select: seleccionUsuario,
      orderBy: { persona: { nombres: 'asc' } },
    });
  }

  buscar(organizacionId: string, usuarioId: string): Promise<UsuarioAdminFila | null> {
    return this.db.usuario.findFirst({
      where: { id: usuarioId, organizacion_id: organizacionId, eliminado_en: null },
      select: seleccionUsuario,
    });
  }

  /** Usuarios distintos con asignación ACTIVA al rol Dueño de sistema en la organización. */
  contarDuenosActivos(organizacionId: string, excluirUsuarioId: string): Promise<number> {
    return this.db.usuario.count({
      where: {
        organizacion_id: organizacionId,
        eliminado_en: null,
        NOT: { id: excluirUsuarioId },
        sucursales: {
          some: {
            estado: 'ACTIVO',
            rol: { es_sistema: true, nombre: 'Dueño', estado: 'ACTIVO' },
          },
        },
      },
    });
  }

  /** El correo es único en toda la plataforma. Igualdad exacta en minúsculas (sin ILIKE). */
  async correoEnUso(correo: string): Promise<boolean> {
    const filas = await this.db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM usuario
      WHERE lower(correo) = ${correo.toLowerCase()} AND eliminado_en IS NULL
      LIMIT 1
    `;
    return filas.length > 0;
  }

  crear(d: DatosUsuarioNuevo): Promise<string> {
    return this.db.$transaction(async (tx) => {
      const persona = await tx.persona.create({
        data: { organizacion_id: d.organizacionId, nombres: d.nombres, apellidos: d.apellidos, correo: d.correo },
        select: { id: true },
      });
      const usuario = await tx.usuario.create({
        data: {
          organizacion_id: d.organizacionId,
          persona_id: persona.id,
          correo: d.correo,
          hash_contrasena: d.hashContrasena,
          debe_cambiar_clave: d.debeCambiarClave,
        },
        select: { id: true },
      });
      await tx.usuarioSucursal.create({
        data: { usuario_id: usuario.id, sucursal_id: d.sucursalId, rol_id: d.rolId, hash_pin: d.hashPin },
      });
      return usuario.id;
    });
  }

  /** Cambia el PIN, limpia su bloqueo y cierra las otras sesiones abiertas con el PIN anterior. */
  async guardarPin(
    usuarioId: string,
    sucursalId: string,
    hashPin: string,
    sesionActualId: string,
    ahora: Date,
  ): Promise<void> {
    await this.db.$transaction([
      this.db.usuarioSucursal.updateMany({
        where: { usuario_id: usuarioId, sucursal_id: sucursalId },
        data: { hash_pin: hashPin, intentos_pin: 0, nivel_bloqueo_pin: 0, pin_bloqueado_hasta: null },
      }),
      this.db.sesion.updateMany({
        where: {
          usuario_id: usuarioId,
          sucursal_id: sucursalId,
          metodo: 'PIN',
          revocada_en: null,
          NOT: { id: sesionActualId },
        },
        data: { revocada_en: ahora },
      }),
    ]);
  }

  /** Obliga a cambiar la contraseña e invalida todas las sesiones del usuario. */
  async forzarCambioClave(usuarioId: string): Promise<void> {
    await this.db.usuario.update({
      where: { id: usuarioId },
      data: { debe_cambiar_clave: true, version_sesion: { increment: 1 } },
    });
  }

  /**
   * Transacción con la fila de la organización bloqueada: dos propietarios no pueden quitarse
   * el acceso el uno al otro a la vez. `NO KEY` para no frenar los INSERT que la referencian.
   */
  conOrganizacionBloqueada<T>(organizacionId: string, fn: (op: OperacionesUsuarios) => Promise<T>): Promise<T> {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organizacion WHERE id = ${organizacionId}::uuid FOR NO KEY UPDATE`;
      return fn({
        hayOtroPropietario: async (excluirUsuarioId) =>
          (await tx.usuario.count({
            where: {
              organizacion_id: organizacionId,
              es_propietario: true,
              estado: 'ACTIVO',
              eliminado_en: null,
              NOT: { id: excluirUsuarioId },
            },
          })) > 0,
        guardarEstado: async (usuarioId, estado) => {
          await tx.usuario.updateMany({ where: { id: usuarioId, organizacion_id: organizacionId }, data: { estado } });
        },
        guardarAsignacion: async (usuarioId, sucursalId, rolId, estado) => {
          await tx.usuarioSucursal.upsert({
            where: { usuario_id_sucursal_id: { usuario_id: usuarioId, sucursal_id: sucursalId } },
            create: { usuario_id: usuarioId, sucursal_id: sucursalId, rol_id: rolId, estado },
            update: { rol_id: rolId, estado },
          });
        },
      });
    });
  }
}
