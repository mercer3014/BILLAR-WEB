import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
// Importación relativa temporal hasta que @taco/shared reexporte esquemas/auth en index.ts
import {
  cambiarSucursalSchema,
  ingresarPinSchema,
  ingresarSchema,
  type CambiarSucursal,
  type Ingresar,
  type IngresarPin,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import type { ContextoSolicitud, SolicitudConContexto } from '../types/contexto-solicitud.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { Publico } from '../decorators/publico.decorator.js';
import { extraerAgenteUsuario, extraerIp, leerCookieFirmada } from '../guards/autenticacion.guard.js';
import { AuthService } from '../services/auth.service.js';
import { COOKIE_DISPOSITIVO, COOKIE_SESION, SesionesService } from '../services/sesiones.service.js';

/**
 * CAPA CONTROLLER: solo HTTP para autenticación y gestión de sesiones.
 * Valida la entrada con Zod, lee/escribe cookies firmadas y delega la lógica a AuthService.
 */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sesiones: SesionesService,
  ) {}

  @Publico()
  @Post('ingresar')
  @HttpCode(HttpStatus.OK)
  async ingresar(
    @Body(new ValidacionZod(ingresarSchema)) datos: Ingresar,
    @Req() req: SolicitudConContexto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, usuarioActual } = await this.auth.ingresarConContrasena(datos, {
      ip: extraerIp(req),
      agenteUsuario: extraerAgenteUsuario(req),
      tokenDispositivo: leerCookieFirmada(req, COOKIE_DISPOSITIVO),
    });

    res.cookie(COOKIE_SESION, token, this.sesiones.opcionesCookieSesion());
    return usuarioActual;
  }

  @Publico()
  @Post('ingresar-pin')
  @HttpCode(HttpStatus.OK)
  async ingresarPin(
    @Body(new ValidacionZod(ingresarPinSchema)) datos: IngresarPin,
    @Req() req: SolicitudConContexto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, usuarioActual } = await this.auth.ingresarConPin(datos, {
      ip: extraerIp(req),
      agenteUsuario: extraerAgenteUsuario(req),
      tokenDispositivo: leerCookieFirmada(req, COOKIE_DISPOSITIVO),
    });

    res.cookie(COOKIE_SESION, token, this.sesiones.opcionesCookieSesion());
    return usuarioActual;
  }

  @Publico()
  @Get('usuarios-pin')
  listarUsuariosPin(@Req() req: SolicitudConContexto) {
    const tokenDispositivo = leerCookieFirmada(req, COOKIE_DISPOSITIVO);
    return this.auth.listarUsuariosPin(tokenDispositivo);
  }

  @Post('salir')
  @HttpCode(HttpStatus.NO_CONTENT)
  async salir(@Contexto() ctx: ContextoSolicitud, @Res({ passthrough: true }) res: Response) {
    await this.auth.salir(ctx);
    res.clearCookie(COOKIE_SESION, this.sesiones.opcionesLimpiarCookieSesion());
  }

  @Get('yo')
  obtenerYo(@Contexto() ctx: ContextoSolicitud) {
    return this.auth.obtenerYo(ctx);
  }

  @Post('cambiar-sucursal')
  @HttpCode(HttpStatus.OK)
  async cambiarSucursal(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(cambiarSucursalSchema)) datos: CambiarSucursal,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, usuarioActual } = await this.auth.cambiarSucursal(ctx, datos);
    res.cookie(COOKIE_SESION, token, this.sesiones.opcionesCookieSesion());
    return usuarioActual;
  }
}
