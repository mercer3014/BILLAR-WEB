import { Injectable } from '@nestjs/common';
import type { EstadoBloqueo } from '@taco/shared';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';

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
  sucursal: { select: seleccionSucursalResumen },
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

/**
 * CAPA MODEL: acceso a usuarios, asignaciones por sucursal y dispositivos registrados.
 * Toda operación sobre una sucursal filtra explícitamente por `sucursal_id`.
 */
@Injectable()
export class UsuariosModel {
  constructor(private readonly db: PrismaService) {}

  buscarPorCorreo(correo: string): Promise<UsuarioAuthFila | null> {
    return this.db.usuario.findFirst({
      where: { correo: { equals: correo, mode: 'insensitive' } },
      select: seleccionUsuarioAuth,
    });
  }

  buscarPorId(usuarioId: string): Promise<UsuarioAuthFila | null> {
    return this.db.usuario.findUnique({
      where: { id: usuarioId },
      select: seleccionUsuarioAuth,
    });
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
