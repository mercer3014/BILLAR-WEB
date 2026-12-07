import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import {
  actualizarSucursalSchema,
  datosSucursalSchema,
  marcaNegocioSchema,
  type ActualizarSucursal,
  type DatosSucursal,
  type GuardarMarcaNegocio,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { SucursalesService } from '../services/sucursales.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/**
 * CAPA CONTROLLER: la sucursal de la sesión y el listado de la organización.
 * El service exige ser propietario y comprueba que el id pertenezca a la organización.
 */
@Requiere('sucursales.gestionar')
@Controller('sucursales')
export class SucursalesController {
  constructor(private readonly sucursales: SucursalesService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.sucursales.listar(ctx);
  }

  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(datosSucursalSchema)) d: DatosSucursal) {
    return this.sucursales.crear(ctx, d);
  }

  @Patch(':id')
  actualizarDatos(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(datosSucursalSchema)) d: DatosSucursal,
  ) {
    return this.sucursales.actualizarDatos(ctx, id, d);
  }

  @Post(':id/desactivar')
  @HttpCode(HttpStatus.OK)
  desactivar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.sucursales.desactivar(ctx, id);
  }

  @Get('actual')
  obtener(@Contexto() ctx: ContextoSolicitud) {
    return this.sucursales.obtener(ctx);
  }

  @Put('actual')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(actualizarSucursalSchema)) d: ActualizarSucursal,
  ) {
    return this.sucursales.actualizar(ctx, d);
  }
}

/**
 * CAPA CONTROLLER: logo y nombre comercial del negocio (la organización).
 * Leerlos solo pide sesión (el menú lateral los muestra a todos); cambiarlos, ser propietario.
 */
@Controller('organizacion')
export class OrganizacionController {
  constructor(private readonly sucursales: SucursalesService) {}

  @Get('marca')
  obtenerMarca(@Contexto() ctx: ContextoSolicitud) {
    return this.sucursales.obtenerMarca(ctx);
  }

  @Requiere('sucursales.gestionar')
  @Put('marca')
  guardarMarca(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(marcaNegocioSchema)) d: GuardarMarcaNegocio,
  ) {
    return this.sucursales.guardarMarca(ctx, d);
  }
}
