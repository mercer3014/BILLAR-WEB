import { Injectable } from '@nestjs/common';
import type { ContextoSolicitud } from '../../../common/contexto/contexto-solicitud.js';
import { BitacoraModel, type DatosRegistroBitacora } from '../models/bitacora.model.js';

/** Registra acciones en la bitácora inmutable. Lo usan los services de todos los módulos. */
@Injectable()
export class BitacoraService {
  constructor(private readonly bitacoraModel: BitacoraModel) {}

  registrar(ctx: ContextoSolicitud, datos: Omit<DatosRegistroBitacora, 'organizacion_id'>): Promise<void> {
    return this.bitacoraModel.insertar({
      ...datos,
      organizacion_id: ctx.organizacionId,
      sucursal_id: datos.sucursal_id ?? ctx.sucursalId,
      usuario_id: datos.usuario_id ?? ctx.usuarioId,
      sesion_id: datos.sesion_id ?? ctx.sesionId,
      dispositivo_id: datos.dispositivo_id ?? ctx.dispositivoId,
      ip: datos.ip ?? ctx.ip,
      agente_usuario: datos.agente_usuario ?? ctx.agenteUsuario,
    });
  }
}
