import { Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Requiere } from '../decorators/requiere.decorator.js';
import { Contexto } from '../decorators/contexto.decorator.js';
import { BarraService } from '../services/barra.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** Comandas pendientes y listas en la barra de la sucursal. */
@Controller('barra')
export class BarraController {
  constructor(private readonly barra: BarraService) {}

  @Requiere('barra.ver')
  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.barra.listar(ctx);
  }

  @Requiere('barra.ver')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('items/:id/listo')
  marcarListo(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.barra.marcarListo(ctx, id);
  }

  @Requiere('barra.ver')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('items/:id/entregado')
  marcarEntregado(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.barra.marcarEntregado(ctx, id);
  }

  @Requiere('barra.ver')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('cuentas/:id/todo-listo')
  todoListo(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.barra.marcarCuentaLista(ctx, id);
  }
}