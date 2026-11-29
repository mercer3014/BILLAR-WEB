import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import type { SolicitudConContexto } from '../types/contexto-solicitud.js';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { CLAVE_PERMITE_CLAVE_PENDIENTE } from '../decorators/permite-clave-pendiente.decorator.js';
import { CLAVE_PERMITE_ORGANIZACION_INACTIVA } from '../decorators/permite-organizacion-inactiva.decorator.js';
import { CLAVE_PUBLICO } from '../decorators/publico.decorator.js';
import { COOKIE_SESION, SesionesService } from '../services/sesiones.service.js';

/** Extensión interna del módulo auth sobre la solicitud HTTP autenticada. */
export type SolicitudAutenticada = SolicitudConContexto & {
  esPropietario?: boolean;
  esAdminPlataforma?: boolean;
};

/**
 * Guard global de autenticación.
 * Lee la cookie firmada `taco_sesion`, valida la sesión deslizante y llena `req.contexto`.
 * Las rutas decoradas con @Publico() omiten esta verificación.
 */
@Injectable()
export class AutenticacionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sesiones: SesionesService,
  ) {}

  async canActivate(ec: ExecutionContext): Promise<boolean> {
    if (ec.getType() !== 'http') return true;

    const esPublico = this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, [
      ec.getHandler(),
      ec.getClass(),
    ]);
    if (esPublico) return true;

    const req = ec.switchToHttp().getRequest<SolicitudAutenticada>();
    const res = ec.switchToHttp().getResponse<Response>();

    const token = leerCookieFirmada(req, COOKIE_SESION);
    if (!token) {
      throw new ErrorNegocio('NO_AUTENTICADO', 'Tu sesión terminó. Vuelve a ingresar.', HttpStatus.UNAUTHORIZED);
    }

    const sesion = await this.sesiones.validar(token);
    if (!sesion) {
      res.clearCookie(COOKIE_SESION, this.sesiones.opcionesLimpiarCookieSesion());
      throw new ErrorNegocio('SESION_INVALIDA', 'Tu sesión terminó. Vuelve a ingresar.', HttpStatus.UNAUTHORIZED);
    }

    // Toda la operación es por sucursal: una sesión sin sucursal (admin de plataforma)
    // no puede usar rutas operativas; tendrá sus propias rutas cuando exista ese panel.
    if (!sesion.sucursalId || !sesion.organizacionId) {
      throw new ErrorNegocio('SIN_SUCURSAL', 'Selecciona una sucursal para continuar.', HttpStatus.FORBIDDEN);
    }

    if (!sesion.organizacionActiva && !this.permite(ec, CLAVE_PERMITE_ORGANIZACION_INACTIVA)) {
      throw new ErrorNegocio(
        'ORGANIZACION_INACTIVA',
        'El acceso de tu empresa está suspendido. Contacta al administrador.',
        HttpStatus.FORBIDDEN,
      );
    }

    if (sesion.debeCambiarClave && !this.permite(ec, CLAVE_PERMITE_CLAVE_PENDIENTE)) {
      throw new ErrorNegocio(
        'DEBE_CAMBIAR_CLAVE',
        'Debes cambiar tu contraseña antes de continuar.',
        HttpStatus.FORBIDDEN,
      );
    }

    if (sesion.renovada) {
      res.cookie(COOKIE_SESION, token, this.sesiones.opcionesCookieSesion());
    }

    req.contexto = {
      usuarioId: sesion.usuarioId,
      organizacionId: sesion.organizacionId,
      sucursalId: sesion.sucursalId,
      sesionId: sesion.sesionId,
      dispositivoId: sesion.dispositivoId,
      permisos: sesion.permisos,
      esPropietario: sesion.esPropietario,
      ip: extraerIp(req),
      agenteUsuario: extraerAgenteUsuario(req),
    };
    req.esPropietario = sesion.esPropietario;
    req.esAdminPlataforma = sesion.esAdminPlataforma;

    return true;
  }

  private permite(ec: ExecutionContext, clave: string): boolean {
    return this.reflector.getAllAndOverride<boolean>(clave, [ec.getHandler(), ec.getClass()]) === true;
  }
}

export function leerCookieFirmada(req: SolicitudConContexto, nombre: string): string | null {
  const cookies = req.signedCookies as Record<string, unknown> | undefined;
  const valor = cookies?.[nombre];
  return typeof valor === 'string' && valor.length > 0 ? valor : null;
}

export function extraerIp(req: SolicitudConContexto): string | null {
  const ip = req.ip || req.socket?.remoteAddress || null;
  return ip ? ip.slice(0, 45) : null;
}

export function extraerAgenteUsuario(req: SolicitudConContexto): string | null {
  const ua = typeof req.get === 'function' ? req.get('user-agent') : req.headers['user-agent'];
  if (typeof ua !== 'string' || ua.length === 0) return null;
  return ua.slice(0, 300);
}
