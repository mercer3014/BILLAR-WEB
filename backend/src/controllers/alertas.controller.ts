import { Controller, Get, Query } from '@nestjs/common';
import { PERMISOS_ENTRAR_ALERTAS, consultaAlertasSchema, type ConsultaAlertas } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { RequiereUno } from '../decorators/requiere-uno.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { AlertasService } from '../services/alertas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: alertas calculadas al momento. */
@Controller('alertas')
export class AlertasController {
  constructor(private readonly alertas: AlertasService) {}

  @RequiereUno(...PERMISOS_ENTRAR_ALERTAS)
  @Get()
  listar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(consultaAlertasSchema)) q: ConsultaAlertas) {
    return this.alertas.listar(ctx, q);
  }
}
