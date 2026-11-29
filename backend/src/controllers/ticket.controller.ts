import { Body, Controller, Get, Put } from '@nestjs/common';
import { guardarTicketSchema, type ConfiguracionTicketDetalle } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { TicketService } from '../services/ticket.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: ticket de cobro e impresora. */
@Requiere('configuracion.editar')
@Controller('ticket')
export class TicketController {
  constructor(private readonly ticket: TicketService) {}

  @Get()
  obtener(@Contexto() ctx: ContextoSolicitud) {
    return this.ticket.obtener(ctx);
  }

  @Put()
  guardar(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(guardarTicketSchema)) d: ConfiguracionTicketDetalle,
  ) {
    return this.ticket.guardar(ctx, d);
  }
}