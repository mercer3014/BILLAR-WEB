import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  filtroMermasSchema,
  registrarMermaSchema,
  type FiltroMermas,
  type RegistrarMerma,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { RequiereUno } from '../decorators/requiere-uno.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { MermasService } from '../services/mermas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: mermas fuera de cuenta (roturas, cortesías, consumo del personal, vencidos, otras). */
@Controller('mermas')
export class MermasController {
  constructor(private readonly mermas: MermasService) {}

  @Requiere('inventario.merma')
  @Post()
  registrar(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(registrarMermaSchema)) d: RegistrarMerma) {
    return this.mermas.registrar(ctx, d);
  }

  @RequiereUno('inventario.merma', 'inventario.ajustar', 'reportes.ver')
  @Get()
  listar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(filtroMermasSchema)) q: FiltroMermas) {
    return this.mermas.listar(ctx, q);
  }

  @Requiere('inventario.merma')
  @Get('productos')
  productos(@Contexto() ctx: ContextoSolicitud) {
    return this.mermas.listarProductos(ctx);
  }
}
