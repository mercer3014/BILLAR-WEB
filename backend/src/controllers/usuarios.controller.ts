import { Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ContenidoJsonGuard } from '../guards/contenido-json.guard.js';
import { UsuariosService } from '../services/usuarios.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: administración de usuarios. */
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Requiere('usuarios.gestionar')
  @UseGuards(ContenidoJsonGuard)
  @Post(':id/desbloquear')
  @HttpCode(HttpStatus.NO_CONTENT)
  desbloquear(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.usuarios.desbloquear(ctx, id);
  }
}
