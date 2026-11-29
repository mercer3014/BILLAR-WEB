import { Controller, Get, Query } from '@nestjs/common';
import {
  filtrosBitacoraOpcionesSchema,
  filtrosBitacoraSchema,
  type FiltrosBitacora,
  type FiltrosBitacoraOpciones,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { BitacoraConsultaService } from '../services/bitacora-consulta.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: consulta de la bitácora (solo lectura). */
@Requiere('bitacora.ver')
@Controller('bitacora')
export class BitacoraController {
  constructor(private readonly consulta: BitacoraConsultaService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(filtrosBitacoraSchema)) q: FiltrosBitacora) {
    return this.consulta.listar(ctx, q);
  }

  @Get('opciones')
  opciones(
    @Contexto() ctx: ContextoSolicitud,
    @Query(new ValidacionZod(filtrosBitacoraOpcionesSchema)) q: FiltrosBitacoraOpciones,
  ) {
    return this.consulta.opciones(ctx, q);
  }
}