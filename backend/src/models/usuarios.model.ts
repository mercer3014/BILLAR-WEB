import { Injectable } from '@nestjs/common';
import { BLOQUEO, type EstadoBloqueo } from '@taco/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionRolConPermisos = {
  id: true,
  nombre: true,
  estado: true,
  permisos: {
    select: {
      valor: true,
      permiso: { select: { codigo: true } },
    },
  },
} satisfies Prisma.RolSelect;

const seleccionSucursalResumen = {
  id: true,
  organizacion_id: true,
  codigo: true,
  nombre: true,
  zona_horaria: true,
  estado: true,
  eliminado_en: true,
} satisfies Prisma.SucursalSelect;

const seleccionUsuarioAuth = {
  id: true,
  organizacion_id: true,
  correo: true,
  hash_contrasena: true,
  es_admin_plataforma: true,
  es_propietario: true,
  estado: true,
  debe_cambiar_clave: true,
  intentos_fallidos: true,
  nivel_bloqueo: true,
  bloqueado_hasta: true,
  bloqueo_permanente: true,
  version_sesion: true,
  eliminado_en: true,
  organizacion: { select: { estado: true } },
  persona: {
    select: {
      nombres: true,
      apellidos: true,
    },
  },
  sucursales: {
    where: { estado: 'ACTIVO' },
    select: {
      id: true,
      sucursal_id: true,
      estado: true,
      sucursal: { select: seleccionSucursalResumen },
      rol: { select: seleccionRolConPermisos },
    },
  },
} satisfies Prisma.UsuarioSelect;

const seleccionUsuarioSucursalPin = {
  id: true,
  usuario_id: true,
  sucursal_id: true,
  hash_pin: true,
  intentos_pin: true,
  nivel_bloqueo_pin: true,
  pin_bloqueado_hasta: true,
  estado: true,
  rol: { select: seleccionRolConPermisos },
  sucursal: { select: seleccionSucursalResumen },
  usuario: { select: seleccionUsuarioAuth },
} satisfies Prisma.UsuarioSucursalSelect;

const seleccionDispositivo = {
  id: true,
  sucursal_id: true,
  nombre: true,
  estado: true,
  sucursal: { select: { ...seleccionSucursalResumen, organizacion: { select: { estado: true } } } },
} satisfies Prisma.DispositivoSelect;

const seleccionUsuarioPinPublico = {
  id: true,
  usuario: {
    select: {
      persona: {
        select: {
          nombres: true,
          apellidos: true,
        },
      },
    },
  },
  rol: {
    select: {
      nombre: true,
    },
  },
} satisfies Prisma.UsuarioSucursalSelect;

export type UsuarioAuthFila = Prisma.UsuarioGetPayload<{ select: typeof seleccionUsuarioAuth }>;
export type UsuarioSucursalPinFila = Prisma.UsuarioSucursalGetPayload<{ select: typeof seleccionUsuarioSucursalPin }>;
export type DispositivoAuthFila = Prisma.DispositivoGetPayload<{ select: typeof seleccionDispositivo }>;
export type UsuarioPinPublicoFila = Prisma.UsuarioSucursalGetPayload<{ select: typeof seleccionUsuarioPinPublico }>;
export type SucursalActivaFila = Prisma.SucursalGetPayload<{ select: typeof seleccionSucursalResumen }>;

export interface UsuarioBloqueosFila {
  id: string;
  intentos_fallidos: number;
  nivel_bloqueo: number;
  bloqueado_hasta: Date | null;
  bloqueo_permanente: boolean;
  sucursales: Array<{ intentos_pin: number; nivel_bloqueo_pin: number; pin_bloqueado_hasta: Date | null }>;
}

/**
 * CAPA MODEL: acceso a usuarios, asignaciones por sucursal y dispositivos registrados.
 * Toda operación sobre una sucursal filtra explícitamente por `sucursal_id`.
 */
@Injectable()
export class UsuariosModel {
  constructor(private readonly db: PrismaService) {}

  /**
   * Igualdad exacta sobre el correo en minúsculas (usa el índice `usuario_correo_unico`).
   * No usar `mode: 'insensitive'`: Prisma lo traduce a ILIKE y `_` actúa como comodín.
   */
  async buscarPorCorreo(correo: string): Promise<UsuarioAuthFila | null> {
    const filas = await this.db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM usuario
      WHERE lower(correo) = ${correo.toLowerCase()} AND eliminado_en IS NULL
      LIMIT 1
    `;
    const id = filas[0]?.id;
    return id ? this.buscarPorId(id) : null;
  }

  /** Usuario de la organización con el estado de sus bloqueos (contraseña y PIN de esta sucursal). */
  buscarBloqueos(organizacionId: string, sucursalId: string, usuarioId: string): Promise<UsuarioBloqueosFila | null> {
    return this.db.usuario.findFirst({
      where: { id: usuarioId, organizacion_id: organizacionId, eliminado_en: null },
      select: {
        id: true,
        intentos_fallidos: true,
        nivel_bloqueo: true,
        bloqueado_hasta: true,
        bloqueo_permanente: true,
        sucursales: {
          where: { sucursal_id: sucursalId },
          select: { intentos_pin: true, nivel_bloqueo_pin: true, pin_bloqueado_hasta: true },
        },
      },
    });
  }

  /** Reinicia el bloqueo de contraseña y el del PIN en esta sucursal. */
  async desbloquear(sucursalId: string, usuarioId: string): Promise<void> {
    await this.db.$transaction([
      this.db.usuario.update({
        where: { id: usuarioId },
        data: { intentos_fallidos: 0, nivel_bloqueo: 0, bloqueado_hasta: null, bloqueo_permanente: false },
      }),
      this.db.usuarioSucursal.updateMany({
        where: { usuario_id: usuarioId, sucursal_id: sucursalId },
        data: { intentos_pin: 0, nivel_bloqueo_pin: 0, pin_bloqueado_hasta: null },
      }),
    ]);
  }

  buscarPorId(usuarioId: string): Promise<UsuarioAuthFila | null> {
    return this.db.usuario.findUnique({
      where: { id: usuarioId },
      select: seleccionUsuarioAuth,
    });
  }

  /**
   * Guarda la contraseña nueva y sube la versión de sesión: las sesiones abiertas con la anterior
   * dejan de valer. Devuelve la versión nueva.
   */
  async cambiarContrasena(usuarioId: string, hash: string): Promise<number> {
    const usuario = await this.db.usuario.update({
      where: { id: usuarioId },
      data: { hash_contrasena: hash, debe_cambiar_clave: false, version_sesion: { increment: 1 } },
      select: { version_sesion: true },
    });
    return usuario.version_sesion;
  }

  listarSucursalesActivasOrganizacion(organizacionId: string): Promise<SucursalActivaFila[]> {
    return this.db.sucursal.findMany({
      where: { organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      select: seleccionSucursalResumen,
      orderBy: [{ codigo: 'asc' }, { nombre: 'asc' }],
    });
  }

  buscarDispositivoPorHash(hashToken: string): Promise<DispositivoAuthFila | null> {
    return this.db.dispositivo.findFirst({
      where: {
        hash_token: hashToken,
        estado: 'ACTIVO',
        sucursal: { estado: 'ACTIVO', eliminado_en: null },
      },
      select: seleccionDispositivo,
    });
  }

  buscarUsuarioSucursalPorId(sucursalId: string, usuarioSucursalId: string): Promise<UsuarioSucursalPinFila | null> {
    return this.db.usuarioSucursal.findFirst({
      where: { id: usuarioSucursalId, sucursal_id: sucursalId },
      select: seleccionUsuarioSucursalPin,
    });
  }

  listarUsuariosPinPorSucursal(sucursalId: string): Promise<UsuarioPinPublicoFila[]> {
    return this.db.usuarioSucursal.findMany({
      where: {
        sucursal_id: sucursalId,
        estado: 'ACTIVO',
        hash_pin: { not: null },
        usuario: { estado: 'ACTIVO', eliminado_en: null },
        rol: { estado: 'ACTIVO' },
      },
      select: seleccionUsuarioPinPublico,
      orderBy: { usuario: { persona: { nombres: 'asc' } } },
    });
  }

  /**
   * Serializa evaluación y actualización de bloqueo de contraseña dentro de una transacción
   * con `SELECT ... FOR UPDATE` sobre `usuario` (evita ganar intentos en ataques en paralelo).
   */
  async conBloqueoUsuario<T>(
    usuarioId: string,
    fn: (
      estadoActual: EstadoBloqueo,
      guardar: (nuevo: EstadoBloqueo) => Promise<void>,
    ) => Promise<T>,
  ): Promise<T> {
    return this.db.$transaction(
      async (tx) => {
        const filas = await tx.$queryRaw<
          Array<{
            intentos_fallidos: number;
            nivel_bloqueo: number;
            bloqueado_hasta: Date | null;
            bloqueo_permanente: boolean;
          }>
        >`
          SELECT intentos_fallidos, nivel_bloqueo, bloqueado_hasta, bloqueo_permanente
          FROM usuario
          WHERE id = ${usuarioId}::uuid
          FOR UPDATE
        `;
        const fila = filas[0];
        if (!fila) {
          throw new Error(`Usuario ${usuarioId} no encontrado al bloquear fila`);
        }

        const estadoActual: EstadoBloqueo = {
          intentosFallidos: Number(fila.intentos_fallidos),
          nivelBloqueo: Number(fila.nivel_bloqueo),
          bloqueadoHasta: fila.bloqueado_hasta,
          bloqueoPermanente: Boolean(fila.bloqueo_permanente),
        };

        const guardar = async (nuevo: EstadoBloqueo): Promise<void> => {
          await tx.usuario.update({
            where: { id: usuarioId },
            data: {
              intentos_fallidos: nuevo.intentosFallidos,
              nivel_bloqueo: nuevo.nivelBloqueo,
              bloqueado_hasta: nuevo.bloqueadoHasta,
              bloqueo_permanente: nuevo.bloqueoPermanente,
            },
          });
        };

        return fn(estadoActual, guardar);
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  }

  /**
   * Serializa evaluación y actualización de bloqueo de PIN dentro de una transacción
   * con `SELECT ... FOR UPDATE` sobre `usuario_sucursal` filtrando por `sucursal_id`.
   */
  async conBloqueoUsuarioSucursal<T>(
    sucursalId: string,
    usuarioSucursalId: string,
    fn: (
      estadoActual: EstadoBloqueo,
      guardar: (
        nuevo: EstadoBloqueo,
        exito?: { usuarioId: string; dispositivoId: string; ahora: Date },
      ) => Promise<void>,
    ) => Promise<T>,
  ): Promise<T> {
    return this.db.$transaction(
      async (tx) => {
        const filas = await tx.$queryRaw<
          Array<{
            intentos_pin: number;
            nivel_bloqueo_pin: number;
            pin_bloqueado_hasta: Date | null;
            bloqueo_permanente: boolean;
          }>
        >`
          SELECT us.intentos_pin, us.nivel_bloqueo_pin, us.pin_bloqueado_hasta, u.bloqueo_permanente
          FROM usuario_sucursal us
          INNER JOIN usuario u ON u.id = us.usuario_id
          WHERE us.id = ${usuarioSucursalId}::uuid AND us.sucursal_id = ${sucursalId}::uuid
          FOR UPDATE OF us
        `;
        const fila = filas[0];
        if (!fila) {
          throw new Error(`Asignación ${usuarioSucursalId} no encontrada al bloquear fila`);
        }

        const nivelBloqueo = Number(fila.nivel_bloqueo_pin);
        const estadoActual: EstadoBloqueo = {
          intentosFallidos: Number(fila.intentos_pin),
          nivelBloqueo,
          bloqueadoHasta: fila.pin_bloqueado_hasta,
          bloqueoPermanente: nivelBloqueo >= BLOQUEO.NIVEL_PERMANENTE || Boolean(fila.bloqueo_permanente),
        };

        const guardar = async (
          nuevo: EstadoBloqueo,
          exito?: { usuarioId: string; dispositivoId: string; ahora: Date },
        ): Promise<void> => {
          await tx.usuarioSucursal.updateMany({
            where: { id: usuarioSucursalId, sucursal_id: sucursalId },
            data: {
              intentos_pin: nuevo.intentosFallidos,
              nivel_bloqueo_pin: nuevo.nivelBloqueo,
              pin_bloqueado_hasta: nuevo.bloqueadoHasta,
            },
          });
          if (exito) {
            await tx.usuario.update({
              where: { id: exito.usuarioId },
              data: { ultimo_ingreso_en: exito.ahora },
            });
            await tx.dispositivo.updateMany({
              where: { id: exito.dispositivoId, sucursal_id: sucursalId },
              data: { ultimo_uso_en: exito.ahora },
            });
          }
        };

        return fn(estadoActual, guardar);
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
  }

  async actualizarBloqueoContrasena(usuarioId: string, estado: EstadoBloqueo): Promise<void> {
    await this.db.usuario.update({
      where: { id: usuarioId },
      data: {
        intentos_fallidos: estado.intentosFallidos,
        nivel_bloqueo: estado.nivelBloqueo,
        bloqueado_hasta: estado.bloqueadoHasta,
        bloqueo_permanente: estado.bloqueoPermanente,
      },
    });
  }

  async registrarIngresoContrasenaExitoso(usuarioId: string, estado: EstadoBloqueo, ahora: Date): Promise<void> {
    await this.db.usuario.update({
      where: { id: usuarioId },
      data: {
        intentos_fallidos: estado.intentosFallidos,
        nivel_bloqueo: estado.nivelBloqueo,
        bloqueado_hasta: estado.bloqueadoHasta,
        ultimo_ingreso_en: ahora,
      },
    });
  }

  async actualizarBloqueoPin(sucursalId: string, usuarioSucursalId: string, estado: EstadoBloqueo): Promise<void> {
    await this.db.usuarioSucursal.updateMany({
      where: { id: usuarioSucursalId, sucursal_id: sucursalId },
      data: {
        intentos_pin: estado.intentosFallidos,
        nivel_bloqueo_pin: estado.nivelBloqueo,
        pin_bloqueado_hasta: estado.bloqueadoHasta,
      },
    });
  }

  async registrarIngresoPinExitoso(
    sucursalId: string,
    usuarioSucursalId: string,
    usuarioId: string,
    dispositivoId: string,
    estado: EstadoBloqueo,
    ahora: Date,
  ): Promise<void> {
    await this.db.$transaction([
      this.db.usuarioSucursal.updateMany({
        where: { id: usuarioSucursalId, sucursal_id: sucursalId },
        data: {
          intentos_pin: estado.intentosFallidos,
          nivel_bloqueo_pin: estado.nivelBloqueo,
          pin_bloqueado_hasta: estado.bloqueadoHasta,
        },
      }),
      this.db.usuario.update({
        where: { id: usuarioId },
        data: { ultimo_ingreso_en: ahora },
      }),
      this.db.dispositivo.updateMany({
        where: { id: dispositivoId, sucursal_id: sucursalId },
        data: { ultimo_uso_en: ahora },
      }),
    ]);
  }
}
