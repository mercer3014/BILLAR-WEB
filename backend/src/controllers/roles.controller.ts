import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { guardarRolSchema, type GuardarRol } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { RolesService } from '../services/roles.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: roles y permisos de la organización. */
@Requiere('usuarios.gestionar')
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.roles.listar(ctx);
  }

  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(guardarRolSchema)) d: GuardarRol) {
    return this.roles.crear(ctx, d);
  }

  @Put(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(guardarRolSchema)) d: GuardarRol,
  ) {
    return this.roles.actualizar(ctx, id, d);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.roles.eliminar(ctx, id);
  }
}