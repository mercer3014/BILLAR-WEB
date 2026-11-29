import { Body, Controller, Get, Put } from '@nestjs/common';
import { actualizarSucursalSchema, type ActualizarSucursal } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { SucursalesService } from '../services/sucursales.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: la sucursal de la sesión (el service exige además ser propietario). */
@Requiere('sucursales.gestionar')
@Controller('sucursales')
export class SucursalesController {
  constructor(private readonly sucursales: SucursalesService) {}

  @Get('actual')
  obtener(@Contexto() ctx: ContextoSolicitud) {
    return this.sucursales.obtener(ctx);
  }

  @Get('actual/fotos')
  fotos(@Contexto() ctx: ContextoSolicitud) {
    return this.sucursales.fotos(ctx);
  }

  @Put('actual')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(actualizarSucursalSchema)) d: ActualizarSucursal,
  ) {
    return this.sucursales.actualizar(ctx, d);
  }
}
