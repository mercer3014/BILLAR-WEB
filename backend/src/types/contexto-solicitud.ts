import type { Request } from 'express';

/**
 * Datos de quién hace la solicitud. Lo llena el guard de autenticación.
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
  /** El propietario pasa todas las comprobaciones de permisos. */
  esPropietario?: boolean;
  ip: string | null;
  agenteUsuario: string | null;
}

export type SolicitudConContexto = Request & { contexto?: ContextoSolicitud };
