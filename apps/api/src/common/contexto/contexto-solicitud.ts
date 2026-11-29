import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

/**
 * Datos de quién hace la solicitud. Lo llena el guard de autenticación (módulo auth).
 * Todos los services reciben este contexto: así cada consulta filtra por sucursal.
 */
export interface ContextoSolicitud {
  usuarioId: string;
  organizacionId: string;
  sucursalId: string;
  sesionId: string;
  dispositivoId: string | null;
  /** códigos de permiso → valor ("true", "20", "TODAS") */
  permisos: Record<string, string>;
  ip: string | null;
  agenteUsuario: string | null;
}

export type SolicitudConContexto = Request & { contexto?: ContextoSolicitud };

/** Uso en controllers: metodo(@Contexto() ctx: ContextoSolicitud) */
export const Contexto = createParamDecorator((_: unknown, ec: ExecutionContext): ContextoSolicitud => {
  const req = ec.switchToHttp().getRequest<SolicitudConContexto>();
  if (!req.contexto) throw new UnauthorizedException();
  return req.contexto;
});
