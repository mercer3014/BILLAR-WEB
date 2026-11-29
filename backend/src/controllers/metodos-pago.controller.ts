import { Controller, Get } from '@nestjs/common';
import { Contexto } from '../decorators/contexto.decorator.js';
import { MetodosPagoService } from '../services/metodos-pago.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: métodos de pago activos. */
@Controller('metodos-pago')
export class MetodosPagoController {
  constructor(private readonly metodos: MetodosPagoService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.metodos.listar(ctx);
  }
}
