import { Injectable } from '@nestjs/common';
import { NoEncontrado } from '../errors/error-negocio.js';
import { UsuariosModel } from '../models/usuarios.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';

/**
 * CAPA SERVICE: administración de usuarios.
 */
@Injectable()
export class UsuariosService {
  constructor(
    private readonly usuarios: UsuariosModel,
    private readonly bitacora: BitacoraService,
  ) {}

  /**
   * Quita el bloqueo por intentos fallidos (contraseña y PIN de la sucursal actual).
   * Solo el propietario puede desbloquear a alguien que no está asignado a esta sucursal.
   */
  async desbloquear(ctx: ContextoSolicitud, usuarioId: string): Promise<void> {
    const antes = await this.usuarios.buscarBloqueos(ctx.organizacionId, ctx.sucursalId, usuarioId);
    if (!antes || (!ctx.esPropietario && antes.sucursales.length === 0)) {
      throw new NoEncontrado('El usuario');
    }

    await this.usuarios.desbloquear(ctx.sucursalId, usuarioId);

    const pin = antes.sucursales[0];
    await this.bitacora.registrar(ctx, {
      modulo: 'usuarios',
      accion: 'desbloquear',
      entidad: 'usuario',
      entidad_id: usuarioId,
      descripcion: 'Bloqueo por intentos fallidos reiniciado',
      datos_antes: {
        intentos_fallidos: antes.intentos_fallidos,
        nivel_bloqueo: antes.nivel_bloqueo,
        bloqueado_hasta: antes.bloqueado_hasta?.toISOString() ?? null,
        bloqueo_permanente: antes.bloqueo_permanente,
        intentos_pin: pin?.intentos_pin ?? null,
        nivel_bloqueo_pin: pin?.nivel_bloqueo_pin ?? null,
        pin_bloqueado_hasta: pin?.pin_bloqueado_hasta?.toISOString() ?? null,
      },
      datos_despues: { nivel_bloqueo: 0, nivel_bloqueo_pin: pin ? 0 : null },
    });
  }
}
