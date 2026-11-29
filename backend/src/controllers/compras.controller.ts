import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { anularCompraSchema, registrarCompraSchema, type AnularCompra, type RegistrarCompra } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ComprasService } from '../services/compras.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: compras, entrada de stock y anulación. */
@Controller('compras')
export class ComprasController {
  constructor(private readonly compras: ComprasService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.compras.listar(ctx);
  }

  @Requiere('compras.registrar')
  @Post()
  registrar(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(registrarCompraSchema)) d: RegistrarCompra) {
    return this.compras.registrar(ctx, d);
  }

  @Get(':id')
  obtener(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.compras.obtener(ctx, id);
  }

  @Requiere('compras.registrar')
  @Post(':id/anular')
  anular(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(anularCompraSchema)) d: AnularCompra,
  ) {
    return this.compras.anular(ctx, id, d);
  }
}
