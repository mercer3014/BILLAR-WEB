import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  asignacionUsuarioSchema,
  cambiarPinSchema,
  crearUsuarioSchema,
  estadoUsuarioSchema,
  type AsignacionUsuario,
  type CambiarPin,
  type CrearUsuario,
  type EstadoUsuarioEntrada,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ContenidoJsonGuard } from '../guards/contenido-json.guard.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { UsuariosService } from '../services/usuarios.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: administración de usuarios. */
@Requiere('usuarios.gestionar')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.usuarios.listar(ctx);
  }

  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearUsuarioSchema)) d: CrearUsuario) {
    return this.usuarios.crear(ctx, d);
  }

  @Patch(':id/asignacion')
  actualizarAsignacion(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(asignacionUsuarioSchema)) d: AsignacionUsuario,
  ) {
    return this.usuarios.actualizarAsignacion(ctx, id, d);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(estadoUsuarioSchema)) d: EstadoUsuarioEntrada,
  ) {
    return this.usuarios.cambiarEstado(ctx, id, d);
  }

  @UseGuards(ContenidoJsonGuard)
  @Post(':id/pin')
  @HttpCode(HttpStatus.NO_CONTENT)
  cambiarPin(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(cambiarPinSchema)) d: CambiarPin,
  ): Promise<void> {
    return this.usuarios.cambiarPin(ctx, id, d);
  }

  @UseGuards(ContenidoJsonGuard)
  @Post(':id/forzar-cambio-clave')
  @HttpCode(HttpStatus.NO_CONTENT)
  forzarCambioClave(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.usuarios.forzarCambioClave(ctx, id);
  }

  @UseGuards(ContenidoJsonGuard)
  @Post(':id/desbloquear')
  @HttpCode(HttpStatus.NO_CONTENT)
  desbloquear(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.usuarios.desbloquear(ctx, id);
  }
}