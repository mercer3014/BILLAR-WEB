import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { tienePermiso } from '@taco/shared';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { CLAVE_PUBLICO } from '../decorators/publico.decorator.js';
import { CLAVE_PERMISO_UNO_DE } from '../decorators/requiere-uno.decorator.js';
import { CLAVE_PERMISO_REQUERIDO } from '../decorators/requiere.decorator.js';
import type { SolicitudAutenticada } from './autenticacion.guard.js';

/**
 * Guard global de autorización por permisos finos.
 * Verifica @Requiere('codigo') contra `req.contexto.permisos`.
 * El propietario (`es_propietario`) pasa siempre.
 */
@Injectable()
export class PermisosGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ec: ExecutionContext): boolean {
    if (ec.getType() !== 'http') return true;

    const esPublico = this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, [
      ec.getHandler(),
      ec.getClass(),
    ]);
    if (esPublico) return true;

    const unoDeRaw = this.reflector.getAllAndOverride<unknown>(CLAVE_PERMISO_UNO_DE, [
      ec.getHandler(),
      ec.getClass(),
    ]);
    const unoDe = Array.isArray(unoDeRaw) ? unoDeRaw.filter((v): v is string => typeof v === 'string') : undefined;
    const codigoPermiso = this.reflector.getAllAndOverride<string | undefined>(CLAVE_PERMISO_REQUERIDO, [
      ec.getHandler(),
      ec.getClass(),
    ]);
    if (!codigoPermiso && !unoDe?.length) return true;

    const req = ec.switchToHttp().getRequest<SolicitudAutenticada>();
    if (!req.contexto) {
      throw new ErrorNegocio('NO_AUTENTICADO', 'Tu sesión terminó. Vuelve a ingresar.', HttpStatus.UNAUTHORIZED);
    }

    if (req.esPropietario) return true;

    const permisos = req.contexto.permisos;
    const permitido =
      (codigoPermiso ? tienePermiso(permisos, codigoPermiso) : false) ||
      (unoDe?.some((c) => tienePermiso(permisos, c)) ?? false);
    if (!permitido) {
      throw new ErrorNegocio('SIN_PERMISO', 'No tienes permiso para esta acción.', HttpStatus.FORBIDDEN);
    }

    return true;
  }
}
