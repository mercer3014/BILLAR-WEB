import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  agregarItemSchema,
  anularCuentaSchema,
  anularItemSchema,
  claveIdempotenciaSchema,
  cobrarCuentaSchema,
  crearCuentaSchema,
  descuentoSchema,
  dividirCuentaSchema,
  type AgregarItem,
  type AnularCuenta,
  type AnularItem,
  type CobrarCuenta,
  type CrearCuenta,
  type CrearDescuento,
  type DividirCuenta,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { CobrosService } from '../services/cobros.service.js';
import { CuentasService } from '../services/cuentas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: cuentas, consumo y cobro. */
@Controller('cuentas')
export class CuentasController {
  constructor(
    private readonly cuentas: CuentasService,
    private readonly cobros: CobrosService,
  ) {}

  @Requiere('cuentas.agregar_item')
  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearCuentaSchema)) d: CrearCuenta) {
    return this.cuentas.crearConsumo(ctx, d);
  }

  /** Antes de `:id`, o «por-cobrar» se tomaría por un identificador */
  @Requiere('cuentas.cobrar')
  @Get('por-cobrar')
  porCobrar(@Contexto() ctx: ContextoSolicitud) {
    return this.cuentas.porCobrar(ctx);
  }

  @Get(':id')
  obtener(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.cuentas.obtener(ctx, id);
  }

  @Requiere('cuentas.descuento')
  @Post(':id/descuentos')
  descontar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(descuentoSchema)) d: CrearDescuento,
  ) {
    return this.cuentas.descontar(ctx, id, d);
  }

  @Requiere('cuentas.anular')
  @Post(':id/anular')
  @HttpCode(200)
  anular(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(anularCuentaSchema)) d: AnularCuenta,
  ) {
    return this.cuentas.anular(ctx, id, d);
  }

  @Requiere('cuentas.agregar_item')
  @Post(':id/items')
  agregarItem(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(agregarItemSchema)) d: AgregarItem,
  ) {
    return this.cuentas.agregarItem(ctx, id, d);
  }

  @Requiere('cuentas.anular_item')
  @Post(':id/items/:itemId/anular')
  @HttpCode(200)
  anularItem(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body(new ValidacionZod(anularItemSchema)) d: AnularItem,
  ) {
    return this.cuentas.anularItem(ctx, id, itemId, d);
  }

  @Requiere('cuentas.cobrar')
  @Post(':id/dividir')
  @HttpCode(200)
  dividir(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') cabecera: string | undefined,
    @Body(new ValidacionZod(dividirCuentaSchema)) d: DividirCuenta,
  ) {
    return this.cuentas.dividir(ctx, id, d, claveDividirOpcional(cabecera, d.claveIdempotencia));
  }

  @Requiere('cuentas.cobrar')
  @Post(':id/cobrar')
  @HttpCode(200)
  cobrar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') cabecera: string | undefined,
    @Body(new ValidacionZod(cobrarCuentaSchema)) d: CobrarCuenta,
  ) {
    return this.cobros.cobrar(ctx, id, d, claveDeCobro(cabecera, d.claveIdempotencia));
  }
}

/** Clave de idempotencia opcional para dividir cuenta (cabecera o cuerpo). */
export function claveDividirOpcional(cabecera: string | undefined, cuerpo: string | undefined): string | undefined {
  const error = (mensaje: string) => new ErrorNegocio('CLAVE_INVALIDA', mensaje, HttpStatus.BAD_REQUEST);
  if (cabecera && cuerpo && cabecera !== cuerpo) throw error('La clave de división no coincide.');
  const clave = cabecera || cuerpo;
  if (!clave) return undefined;
  const valida = claveIdempotenciaSchema.safeParse(clave);
  if (!valida.success) throw error('La clave de división no es válida.');
  return valida.data;
}

/** La clave puede llegar en la cabecera `Idempotency-Key` o en el cuerpo; sin ella no se cobra. */
export function claveDeCobro(cabecera: string | undefined, cuerpo: string | undefined): string {
  const error = (mensaje: string) => new ErrorNegocio('CLAVE_INVALIDA', mensaje, HttpStatus.BAD_REQUEST);
  if (cabecera && cuerpo && cabecera !== cuerpo) throw error('La clave de cobro no coincide.');
  const clave = cabecera || cuerpo;
  if (!clave) throw error('Falta la clave de cobro.');
  const valida = claveIdempotenciaSchema.safeParse(clave);
  if (!valida.success) throw error('La clave de cobro no es válida.');
  return valida.data;
}
