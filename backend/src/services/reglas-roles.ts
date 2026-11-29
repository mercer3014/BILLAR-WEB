import { HttpStatus } from '@nestjs/common';
import { permisosExcedidos } from '@taco/shared';
import { ErrorNegocio } from '../errors/error-negocio.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** Reglas que comparten la administración de usuarios y la de roles. */

export const ROL_DUENO = 'Dueño';

export function esRolDueno(rol: { nombre: string; es_sistema: boolean }): boolean {
  return rol.es_sistema && rol.nombre === ROL_DUENO;
}

/** Permisos tal como los lee la sesión: sin valor equivale a "true". */
export function mapaPermisos(rol: {
  permisos: Array<{ valor: string | null; permiso: { codigo: string } }>;
}): Record<string, string> {
  return Object.fromEntries(rol.permisos.map((p) => [p.permiso.codigo, p.valor || 'true']));
}

/** ¿Estos permisos dan más de lo que tiene quien hace la solicitud? El propietario lo tiene todo. */
export function superaAlSolicitante(ctx: ContextoSolicitud, permisos: Record<string, string>): boolean {
  return !ctx.esPropietario && permisosExcedidos(ctx.permisos, permisos).length > 0;
}

export function errorSinPermiso(codigo: string, mensaje: string): ErrorNegocio {
  return new ErrorNegocio(codigo, mensaje, HttpStatus.FORBIDDEN);
}
