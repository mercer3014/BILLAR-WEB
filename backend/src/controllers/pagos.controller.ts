import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { rechazarPagoSchema, type RechazarPago } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ContenidoJsonGuard } from '../guards/contenido-json.guard.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { PagosService } from '../services/pagos.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: verificación de pagos QR, tarjeta y transferencia. */
@Controller('pagos')
export class PagosController {
  constructor(private readonly pagos: PagosService) {}

  @Requiere('caja.confirmar_qr')
  @Get('pendientes')
  pendientes(@Contexto() ctx: ContextoSolicitud) {
    return this.pagos.pendientes(ctx);
  }

  @Requiere('caja.confirmar_qr')
  @UseGuards(ContenidoJsonGuard)
  @Post(':id/confirmar')
  @HttpCode(200)
  confirmar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.pagos.confirmar(ctx, id);
  }

  @Requiere('caja.confirmar_qr')
  @Post(':id/rechazar')
  @HttpCode(200)
  rechazar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(rechazarPagoSchema)) d: RechazarPago,
  ) {
    return this.pagos.rechazar(ctx, id, d);
  }
}
