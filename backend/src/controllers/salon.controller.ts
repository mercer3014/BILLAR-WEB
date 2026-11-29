import { Controller, Get } from '@nestjs/common';
import type { ResumenSalon } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { SalonService } from '../services/salon.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/**
 * CAPA CONTROLLER: entrega el estado en vivo del salón de la sucursal de la sesión.
 */
@Controller('salon')
export class SalonController {
  constructor(private readonly salon: SalonService) {}

  @Get()
  obtener(@Contexto() ctx: ContextoSolicitud): Promise<ResumenSalon> {
    return this.salon.obtenerResumen(ctx);
  }
}
