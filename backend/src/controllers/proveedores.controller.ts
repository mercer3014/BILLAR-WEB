import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { guardarProveedorSchema, type GuardarProveedor } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ProveedoresService } from '../services/proveedores.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: ficha de proveedores. */
@Controller('proveedores')
export class ProveedoresController {
  constructor(private readonly proveedores: ProveedoresService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.proveedores.listar(ctx);
  }

  @Requiere('proveedores.editar')
  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(guardarProveedorSchema)) d: GuardarProveedor) {
    return this.proveedores.crear(ctx, d);
  }

  @Requiere('proveedores.editar')
  @Patch(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(guardarProveedorSchema)) d: GuardarProveedor,
  ) {
    return this.proveedores.actualizar(ctx, id, d);
  }

  @Requiere('proveedores.editar')
  @Delete(':id')
  eliminar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.proveedores.eliminar(ctx, id);
  }
}
