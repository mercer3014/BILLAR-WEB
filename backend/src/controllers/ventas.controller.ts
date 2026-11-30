import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import {
  crearVentaMostradorSchema,
  listarVentasMostradorSchema,
  claveIdempotenciaSchema,
  type CrearVentaMostrador,
  type ListarVentasMostrador,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { VentasService } from '../services/ventas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: ventas de mostrador. */
@Controller('ventas')
export class VentasController {
  constructor(private readonly ventas: VentasService) {}

  @Requiere('cuentas.agregar_item')
  @Post()
  @HttpCode(HttpStatus.OK)
  crear(
    @Contexto() ctx: ContextoSolicitud,
    @Headers('idempotency-key') cabecera: string | undefined,
    @Body(new ValidacionZod(crearVentaMostradorSchema)) d: CrearVentaMostrador,
  ) {
    return this.ventas.crear(ctx, d, claveVentaOpcional(cabecera, d.claveIdempotencia));
  }

  @Requiere('cuentas.cobrar')
  @Get()
  listar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(listarVentasMostradorSchema)) q: ListarVentasMostrador) {
    return this.ventas.listar(ctx, q);
  }
}

function claveVentaOpcional(cabecera: string | undefined, cuerpo: string | undefined): string | undefined {
  const error = (mensaje: string) => new ErrorNegocio('CLAVE_INVALIDA', mensaje, HttpStatus.BAD_REQUEST);
  if (cabecera && cuerpo && cabecera !== cuerpo) throw error('La clave de venta no coincide.');
  const clave = cabecera || cuerpo;
  if (!clave) return undefined;
  const valida = claveIdempotenciaSchema.safeParse(clave);
  if (!valida.success) throw error('La clave de venta no es válida.');
  return valida.data;
}