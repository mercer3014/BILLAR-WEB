import { ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ErrorNegocio } from '../errors/error-negocio.js';
import type { SolicitudConContexto } from '../types/contexto-solicitud.js';
import { extraerIp } from './autenticacion.guard.js';

/**
 * Guard global de límite de solicitudes por IP (@nestjs/throttler).
 * Usa `req.ip` (respetando `trust proxy`) y responde 429 con el formato estándar de la API.
 */
@Injectable()
export class LimiteSolicitudesGuard extends ThrottlerGuard {
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    return super.shouldSkip(context);
  }

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    return extraerIp(req as unknown as SolicitudConContexto) ?? 'desconocido';
  }

  protected override async throwThrottlingException(): Promise<void> {
    throw new ErrorNegocio(
      'DEMASIADOS_INTENTOS',
      'Demasiados intentos. Espera un momento.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
