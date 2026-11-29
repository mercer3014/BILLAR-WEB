import { z } from 'zod';
import { valorPermisoValido } from '../rules/permisos.rule.js';
import { correoSchema, nombreCosaSchema, nombrePersonaSchema } from './campos.schema.js';
import { contrasenaSchema, idSchema, pinSchema } from './comunes.schema.js';
import { textoOpcionalSchema } from './sucursal.schema.js';

/** Administración de usuarios y roles. La sucursal es siempre la de la sesión. */

export const crearUsuarioSchema = z
  .strictObject({
    nombres: nombrePersonaSchema,
    apellidos: nombrePersonaSchema.optional(),
    /** Para ingresar con correo; sin él la persona solo entra con PIN */
    correo: correoSchema.optional(),
    /** Contraseña temporal: tendrá que cambiarla al entrar */
    contrasena: contrasenaSchema.optional(),
    pin: pinSchema.optional(),
    rolId: idSchema,
  })
  .superRefine((d, ctx) => {
    const error = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (d.correo && !d.contrasena) error('contrasena', 'Escribe una contraseña temporal');
    if (d.contrasena && !d.correo) error('correo', 'La contraseña necesita un correo');
    if (!d.correo && !d.pin) error('pin', 'Indica un correo o un PIN');
  });

export const asignacionUsuarioSchema = z.strictObject({ rolId: idSchema, activo: z.boolean() });
export const cambiarPinSchema = z.strictObject({ pin: pinSchema });
export const estadoUsuarioSchema = z.strictObject({ activo: z.boolean() });

export const guardarRolSchema = z.strictObject({
  nombre: nombreCosaSchema.pipe(z.string().min(2, 'Mínimo 2 caracteres').max(60, 'Máximo 60 caracteres')),
  descripcion: textoOpcionalSchema(200),
  /** código → valor. Un permiso que no está aquí queda quitado. */
  permisos: z.record(z.string().max(80), z.string().max(40)).superRefine((permisos, ctx) => {
    for (const [codigo, valor] of Object.entries(permisos)) {
      if (!valorPermisoValido(codigo, valor)) {
        ctx.addIssue({ code: 'custom', path: [codigo], message: 'Permiso o valor no válido' });
      }
    }
  }),
});

export type CrearUsuario = z.infer<typeof crearUsuarioSchema>;
export type AsignacionUsuario = z.infer<typeof asignacionUsuarioSchema>;
export type CambiarPin = z.infer<typeof cambiarPinSchema>;
export type EstadoUsuarioEntrada = z.infer<typeof estadoUsuarioSchema>;
export type GuardarRol = z.infer<typeof guardarRolSchema>;

export interface UsuarioAdministrado {
  id: string;
  nombre: string;
  correo: string | null;
  esPropietario: boolean;
  esTuUsuario: boolean;
  activo: boolean;
  tieneContrasena: boolean;
  debeCambiarClave: boolean;
  /** Bloqueado por intentos fallidos (contraseña o PIN de esta sucursal) */
  bloqueado: boolean;
  ultimoIngresoEn: string | null;
  /** Acceso a la sucursal de la sesión; null si nunca lo tuvo */
  asignacion: { rolId: string; rol: string; activo: boolean; tienePin: boolean } | null;
  /** Tiene acceso a otras sucursales además de esta */
  enOtrasSucursales: boolean;
}

export interface RolDetalle {
  id: string;
  nombre: string;
  descripcion: string | null;
  esSistema: boolean;
  activo: boolean;
  permisos: Record<string, string>;
  /** Asignaciones en todas las sucursales */
  usuarios: number;
}
