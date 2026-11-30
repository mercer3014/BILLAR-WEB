import { Controller, Get, Query } from '@nestjs/common';
import { consultaPanelSchema, type ConsultaPanel } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { AlertasService } from '../services/alertas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: panel resumido del dueño. */
@Controller('panel')
export class PanelController {
  constructor(private readonly alertas: AlertasService) {}

  @Requiere('reportes.ver')
  @Get()
  panel(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(consultaPanelSchema)) q: ConsultaPanel) {
    return this.alertas.panel(ctx, q);
  }
}
