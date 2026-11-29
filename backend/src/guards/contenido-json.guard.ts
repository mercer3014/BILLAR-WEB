import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ErrorNegocio } from '../errors/error-negocio.js';

/**
 * Para rutas de escritura sin cuerpo: exigir `Content-Type: application/json` obliga al navegador
 * a hacer una consulta previa (CORS), que un origen no permitido no supera.
 */
@Injectable()
export class ContenidoJsonGuard implements CanActivate {
  canActivate(ec: ExecutionContext): boolean {
    const req = ec.switchToHttp().getRequest<Request>();
    const contentType = req.headers['content-type'];
    if (!contentType || !/^application\/json(?:\s*;|$)/i.test(contentType)) {
      throw new ErrorNegocio(
        'CONTENIDO_NO_SOPORTADO',
        'Solo se acepta contenido JSON (application/json).',
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    }
    return true;
  }
}
