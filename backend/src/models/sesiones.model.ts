import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { MetodoIngreso, Prisma } from '../generated/prisma/client.js';

const seleccionSesion = {
  id: true,
  usuario_id: true,
  sucursal_id: true,
  dispositivo_id: true,
  metodo: true,
  version_sesion: true,
  creada_en: true,
  ultima_actividad_en: true,
  expira_en: true,
  revocada_en: true,
  usuario: {
    select: {
      id: true,
      organizacion_id: true,
      correo: true,
      estado: true,
      eliminado_en: true,
      es_propietario: true,
      es_admin_plataforma: true,
      debe_cambiar_clave: true,
      bloqueo_permanente: true,
      version_sesion: true,
      organizacion: { select: { estado: true } },
      persona: { select: { nombres: true, apellidos: true } },
      sucursales: {
        where: { estado: 'ACTIVO' },
        select: {
          id: true,
          sucursal_id: true,
          estado: true,
          rol: {
            select: {
              id: true,
              nombre: true,
              estado: true,
              permisos: {
                select: {
                  valor: true,
                  permiso: { select: { codigo: true } },
                },
              },
            },
          },
        },
      },
    },
  },
  sucursal: {
    select: {
      id: true,
      organizacion_id: true,
      codigo: true,
      nombre: true,
      zona_horaria: true,
      estado: true,
      eliminado_en: true,
    },
  },
  dispositivo: {
    select: {
      id: true,
      sucursal_id: true,
      estado: true,
    },
  },
} satisfies Prisma.SesionSelect;

export type SesionConRelaciones = Prisma.SesionGetPayload<{ select: typeof seleccionSesion }>;

export interface DatosCrearSesion {
  usuario_id: string;
  sucursal_id: string | null;
  dispositivo_id: string | null;
  hash_token: string;
  metodo: MetodoIngreso;
  version_sesion: number;
  ip: string | null;
  agente_usuario: string | null;
  ultima_actividad_en: Date;
  expira_en: Date;
}

export interface SesionCreadaFila {
  id: string;
  usuario_id: string;
  sucursal_id: string | null;
  dispositivo_id: string | null;
  metodo: MetodoIngreso;
  version_sesion: number;
  creada_en: Date;
  ultima_actividad_en: Date;
  expira_en: Date;
}

/**
 * CAPA MODEL: persistencia de sesiones.
 * Las sesiones nunca se borran; al cerrarse se marca `revocada_en`.
 */
@Injectable()
export class SesionesModel {
  constructor(private readonly db: PrismaService) {}

  crear(datos: DatosCrearSesion): Promise<SesionCreadaFila> {
    return this.db.sesion.create({
      data: {
        usuario_id: datos.usuario_id,
        sucursal_id: datos.sucursal_id,
        dispositivo_id: datos.dispositivo_id,
        hash_token: datos.hash_token,
        metodo: datos.metodo,
        version_sesion: datos.version_sesion,
        ip: datos.ip?.slice(0, 45) ?? null,
        agente_usuario: datos.agente_usuario?.slice(0, 300) ?? null,
        ultima_actividad_en: datos.ultima_actividad_en,
        expira_en: datos.expira_en,
      },
      select: {
        id: true,
        usuario_id: true,
        sucursal_id: true,
        dispositivo_id: true,
        metodo: true,
        version_sesion: true,
        creada_en: true,
        ultima_actividad_en: true,
        expira_en: true,
      },
    });
  }

  buscarPorHashToken(hashToken: string): Promise<SesionConRelaciones | null> {
    return this.db.sesion.findUnique({
      where: { hash_token: hashToken },
      select: seleccionSesion,
    });
  }

  buscarResumenPorId(sesionId: string): Promise<{ id: string; metodo: MetodoIngreso } | null> {
    return this.db.sesion.findUnique({
      where: { id: sesionId },
      select: { id: true, metodo: true },
    });
  }

  async actualizarActividad(sesionId: string, ultimaActividadEn: Date, expiraEn: Date): Promise<void> {
    await this.db.sesion.updateMany({
      where: { id: sesionId, revocada_en: null },
      data: { ultima_actividad_en: ultimaActividadEn, expira_en: expiraEn },
    });
  }

  async revocar(sesionId: string, revocadaEn: Date): Promise<void> {
    await this.db.sesion.updateMany({
      where: { id: sesionId, revocada_en: null },
      data: { revocada_en: revocadaEn },
    });
  }
}
