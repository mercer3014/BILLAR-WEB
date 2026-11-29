import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { ContextoSolicitud, SolicitudConContexto } from '../types/contexto-solicitud.js';

/** Uso en controllers: metodo(@Contexto() ctx: ContextoSolicitud) */
export const Contexto = createParamDecorator((_: unknown, ec: ExecutionContext): ContextoSolicitud => {
  const req = ec.switchToHttp().getRequest<SolicitudConContexto>();
  if (!req.contexto) throw new UnauthorizedException();
  return req.contexto;
});
