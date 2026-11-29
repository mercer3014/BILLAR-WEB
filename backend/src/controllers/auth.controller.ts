import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import {
  cambiarClaveSchema,
  cambiarSucursalSchema,
  correoSchema,
  idSchema,
  ingresarPinSchema,
  type CambiarClave,
  type CambiarSucursal,
  type Ingresar,
  type IngresarPin,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { PermiteClavePendiente } from '../decorators/permite-clave-pendiente.decorator.js';
import { PermiteOrganizacionInactiva } from '../decorators/permite-organizacion-inactiva.decorator.js';
import { Publico } from '../decorators/publico.decorator.js';
import { extraerAgenteUsuario, extraerIp, leerCookieFirmada } from '../guards/autenticacion.guard.js';
import { ContenidoJsonGuard } from '../guards/contenido-json.guard.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { AuthService } from '../services/auth.service.js';
import { COOKIE_DISPOSITIVO, COOKIE_SESION, SesionesService } from '../services/sesiones.service.js';
import type { ContextoSolicitud, SolicitudConContexto } from '../types/contexto-solicitud.js';

/** Esquemas estrictos en el borde HTTP (rechazan campos desconocidos y usan validadores de campos.schema.ts). */
const ingresarEstrictoSchema = z.strictObject({
  correo: correoSchema,
  contrasena: z.string().min(1, 'Ingresa tu contraseña').max(128, 'Contraseña demasiado larga'),
  sucursalId: idSchema.optional(),
});

const ingresarPinEstrictoSchema = ingresarPinSchema.strict();
const cambiarSucursalEstrictoSchema = cambiarSucursalSchema.strict();

/**
 * CAPA CONTROLLER: solo HTTP para autenticación y gestión de sesiones.
 * Valida la entrada con Zod estricto, lee/escribe cookies firmadas y delega la lógica a AuthService.
 */
@PermiteClavePendiente()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sesiones: SesionesService,
  ) {}

  @Publico()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('ingresar')
  @HttpCode(HttpStatus.OK)
  async ingresar(
    @Body(new ValidacionZod(ingresarEstrictoSchema)) datos: Ingresar,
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
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('ingresar-pin')
  @HttpCode(HttpStatus.OK)
  async ingresarPin(
    @Body(new ValidacionZod(ingresarPinEstrictoSchema)) datos: IngresarPin,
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

  @PermiteOrganizacionInactiva()
  @UseGuards(ContenidoJsonGuard)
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

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('cambiar-clave')
  @HttpCode(HttpStatus.OK)
  async cambiarClave(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(cambiarClaveSchema)) datos: CambiarClave,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, usuarioActual } = await this.auth.cambiarClave(ctx, datos);
    res.cookie(COOKIE_SESION, token, this.sesiones.opcionesCookieSesion());
    return usuarioActual;
  }

  @Post('cambiar-sucursal')
  @HttpCode(HttpStatus.OK)
  async cambiarSucursal(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(cambiarSucursalEstrictoSchema)) datos: CambiarSucursal,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, usuarioActual } = await this.auth.cambiarSucursal(ctx, datos);
    res.cookie(COOKIE_SESION, token, this.sesiones.opcionesCookieSesion());
    return usuarioActual;
  }
}
