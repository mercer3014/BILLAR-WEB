import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  actualizarReservaSchema,
  crearReservaSchema,
  listarReservasSchema,
  type ActualizarReserva,
  type CrearReserva,
  type ListarReservas,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ContenidoJsonGuard } from '../guards/contenido-json.guard.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ReservasService } from '../services/reservas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: agenda y gestión de reservas por sucursal. */
@Controller('reservas')
export class ReservasController {
  constructor(private readonly reservas: ReservasService) {}

  @Requiere('reservas.gestionar')
  @Get()
  listar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(listarReservasSchema)) d: ListarReservas) {
    return this.reservas.listar(ctx, d);
  }

  @Requiere('reservas.gestionar')
  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearReservaSchema)) d: CrearReserva) {
    return this.reservas.crear(ctx, d);
  }

  @Requiere('reservas.gestionar')
  @Patch(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(actualizarReservaSchema)) d: ActualizarReserva,
  ) {
    return this.reservas.actualizar(ctx, id, d);
  }

  @Requiere('reservas.gestionar')
  @UseGuards(ContenidoJsonGuard)
  @Post(':id/cancelar')
  @HttpCode(200)
  cancelar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.reservas.cancelar(ctx, id);
  }

  @Requiere('reservas.gestionar')
  @UseGuards(ContenidoJsonGuard)
  @Post(':id/no-show')
  @HttpCode(200)
  marcarNoShow(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.reservas.marcarNoShow(ctx, id);
  }
}
