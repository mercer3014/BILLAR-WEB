import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ContenidoJsonGuard } from '../guards/contenido-json.guard.js';
import { ComprobantesService } from '../services/comprobantes.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: ticket de cobro. */
@Controller()
export class ComprobantesController {
  constructor(private readonly comprobantes: ComprobantesService) {}

  @Requiere('comprobantes.reimprimir')
  @Get('comprobantes')
  recientes(@Contexto() ctx: ContextoSolicitud) {
    return this.comprobantes.recientes(ctx);
  }

  @Requiere('cuentas.cobrar')
  @UseGuards(ContenidoJsonGuard)
  @Post('cuentas/:id/ticket')
  @HttpCode(200)
  imprimir(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.comprobantes.imprimir(ctx, id);
  }

  @Requiere('comprobantes.reimprimir')
  @UseGuards(ContenidoJsonGuard)
  @Post('cuentas/:id/ticket/reimprimir')
  @HttpCode(200)
  reimprimir(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.comprobantes.reimprimir(ctx, id);
  }
}
