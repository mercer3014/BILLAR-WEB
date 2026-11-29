import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import {
  actualizarMesaSchema,
  crearMesaSchema,
  ordenarMesasSchema,
  type ActualizarMesa,
  type CrearMesa,
  type OrdenarMesas,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { MesasService } from '../services/mesas.service.js';

/**
 * CAPA CONTROLLER: solo HTTP. Recibe, valida la forma de los datos con Zod,
 * llama al service y responde. Sin lógica de negocio ni acceso a la base.
 * (Los permisos se agregan con el decorador @Requiere('mesas.editar') del módulo auth.)
 */
@Controller('mesas')
export class MesasController {
  constructor(private readonly mesas: MesasService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.mesas.listar(ctx);
  }

  @Get(':id')
  obtener(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.mesas.obtener(ctx, id);
  }

  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearMesaSchema)) d: CrearMesa) {
    return this.mesas.crear(ctx, d);
  }

  @Patch(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(actualizarMesaSchema)) d: ActualizarMesa,
  ) {
    return this.mesas.actualizar(ctx, id, d);
  }

  @Put('orden')
  @HttpCode(204)
  ordenar(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(ordenarMesasSchema)) d: OrdenarMesas) {
    return this.mesas.ordenar(ctx, d);
  }

  @Delete(':id')
  @HttpCode(204)
  eliminar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.mesas.eliminar(ctx, id);
  }
}
