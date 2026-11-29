import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import {
  actualizarTarifaSchema,
  cambiarEstadoTarifaSchema,
  crearTarifaSchema,
  type ActualizarTarifa,
  type CambiarEstadoTarifa,
  type CrearTarifa,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { TarifasService } from '../services/tarifas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: tarifas de la sucursal. */
@Requiere('tarifas.editar')
@Controller('tarifas')
export class TarifasController {
  constructor(private readonly tarifas: TarifasService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.tarifas.listar(ctx);
  }

  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearTarifaSchema)) d: CrearTarifa) {
    return this.tarifas.crear(ctx, d);
  }

  @Put(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(actualizarTarifaSchema)) d: ActualizarTarifa,
  ) {
    return this.tarifas.actualizar(ctx, id, d);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(cambiarEstadoTarifaSchema)) d: CambiarEstadoTarifa,
  ) {
    return this.tarifas.cambiarEstado(ctx, id, d);
  }
}
