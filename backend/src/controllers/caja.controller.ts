import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  abrirTurnoSchema,
  arquearTurnoSchema,
  cerrarTurnoSchema,
  claveIdempotenciaSchema,
  crearMovimientoCajaSchema,
  type AbrirTurno,
  type ArquearTurno,
  type CerrarTurno,
  type CrearMovimientoCaja,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ArqueosService } from '../services/arqueos.service.js';
import { CajaService } from '../services/caja.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: turno de caja, movimientos, arqueo, cierre y reportes. */
@Controller('caja')
export class CajaController {
  constructor(
    private readonly caja: CajaService,
    private readonly arqueos: ArqueosService,
  ) {}

  @Requiere('caja.abrir_cerrar')
  @Get('turno-actual')
  turnoActual(@Contexto() ctx: ContextoSolicitud) {
    return this.caja.turnoActual(ctx);
  }

  @Requiere('caja.abrir_cerrar')
  @Get('denominaciones')
  denominaciones(@Contexto() ctx: ContextoSolicitud) {
    return this.caja.denominaciones(ctx);
  }

  @Requiere('caja.movimientos')
  @Get('motivos')
  motivos(@Contexto() ctx: ContextoSolicitud) {
    return this.caja.motivos(ctx);
  }

  @Requiere('caja.abrir_cerrar')
  @Post('turnos')
  abrir(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(abrirTurnoSchema)) d: AbrirTurno) {
    return this.caja.abrirTurno(ctx, d);
  }

  @Requiere('caja.movimientos')
  @Post('movimientos')
  movimiento(
    @Contexto() ctx: ContextoSolicitud,
    @Headers('idempotency-key') cabecera: string | undefined,
    @Body(new ValidacionZod(crearMovimientoCajaSchema)) d: CrearMovimientoCaja,
  ) {
    return this.caja.registrarMovimiento(ctx, d, claveOpcional(cabecera, d.claveIdempotencia));
  }

  @Requiere('caja.ver_esperado')
  @Get('reporte-x')
  reporteX(@Contexto() ctx: ContextoSolicitud) {
    return this.arqueos.reporteX(ctx);
  }

  @Requiere('caja.abrir_cerrar')
  @Post('turnos/:id/arqueo')
  arqueo(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(arquearTurnoSchema)) d: ArquearTurno,
  ) {
    return this.arqueos.arquear(ctx, id, d);
  }

  @Requiere('caja.abrir_cerrar')
  @Post('turnos/:id/cerrar')
  @HttpCode(200)
  cerrar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') cabecera: string | undefined,
    @Body(new ValidacionZod(cerrarTurnoSchema)) d: CerrarTurno,
  ) {
    return this.arqueos.cerrar(ctx, id, d, claveOpcional(cabecera, d.claveIdempotencia));
  }
}

/** La clave puede llegar en la cabecera `Idempotency-Key` o en el cuerpo; es opcional. */
function claveOpcional(cabecera: string | undefined, cuerpo: string | undefined): string | null {
  const error = (mensaje: string) => new ErrorNegocio('CLAVE_INVALIDA', mensaje, HttpStatus.BAD_REQUEST);
  if (cabecera && cuerpo && cabecera !== cuerpo) throw error('La clave del envío no coincide.');
  const clave = cabecera || cuerpo;
  if (!clave) return null;
  const valida = claveIdempotenciaSchema.safeParse(clave);
  if (!valida.success) throw error('La clave del envío no es válida.');
  return valida.data;
}
