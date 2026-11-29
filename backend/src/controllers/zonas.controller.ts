import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import {
  actualizarZonaSchema,
  crearZonaSchema,
  ordenarZonasSchema,
  type ActualizarZona,
  type CrearZona,
  type OrdenarZonas,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ZonasService } from '../services/zonas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: zonas del salón. */
@Requiere('mesas.editar')
@Controller('zonas')
export class ZonasController {
  constructor(private readonly zonas: ZonasService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.zonas.listar(ctx);
  }

  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearZonaSchema)) d: CrearZona) {
    return this.zonas.crear(ctx, d);
  }

  @Put('orden')
  @HttpCode(HttpStatus.NO_CONTENT)
  ordenar(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(ordenarZonasSchema)) d: OrdenarZonas) {
    return this.zonas.ordenar(ctx, d);
  }

  @Patch(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(actualizarZonaSchema)) d: ActualizarZona,
  ) {
    return this.zonas.actualizar(ctx, id, d);
  }
}

/** Catálogo de tipos de mesa, para el formulario de mesas. */
@Requiere('mesas.editar')
@Controller('tipos-mesa')
export class TiposMesaController {
  constructor(private readonly zonas: ZonasService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.zonas.tiposMesa(ctx);
  }
}
