import { z } from 'zod';
import { contrasenaSchema, idSchema, pinSchema } from './comunes.schema.js';

/** POST /auth/cambiar-clave. Que la nueva sea distinta lo comprueba el servidor tras verificar la actual. */
export const cambiarClaveSchema = z.strictObject({
  claveActual: z.string().min(1, 'Ingresa tu contraseña actual').max(128, 'Contraseña demasiado larga'),
  claveNueva: contrasenaSchema,
});

export type CambiarClave = z.infer<typeof cambiarClaveSchema>;

/** Ingreso con correo y contraseña (encargados, dueño, administrador). */
export const ingresarSchema = z.object({
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .max(160, 'Correo demasiado largo')
    .pipe(z.email('Correo inválido')),
  contrasena: z.string().min(1, 'Ingresa tu contraseña').max(128, 'Contraseña demasiado larga'),
  sucursalId: idSchema.optional(),
});

/** Ingreso rápido con PIN desde un dispositivo registrado de la sucursal. */
export const ingresarPinSchema = z.object({
  usuarioSucursalId: idSchema,
  pin: pinSchema,
});

/** Cambio de sucursal activa para usuarios con acceso a varias sucursales. */
export const cambiarSucursalSchema = z.object({
  sucursalId: idSchema,
});

export type Ingresar = z.infer<typeof ingresarSchema>;
export type IngresarPin = z.infer<typeof ingresarPinSchema>;
export type CambiarSucursal = z.infer<typeof cambiarSucursalSchema>;

/** Resumen seguro de un usuario disponible para la pantalla de ingreso con PIN. */
export interface UsuarioPinDisponible {
  usuarioSucursalId: string;
  nombre: string;
  iniciales: string;
  rol: string;
  color: string;
}

/** Sucursal accesible por el usuario actual. */
export interface SucursalDisponible {
  id: string;
  codigo: string;
  nombre: string;
  rol: string;
}

/** Respuesta de GET /auth/yo (sin datos sensibles). */
export interface UsuarioActual {
  usuario: {
    id: string;
    organizacionId: string | null;
    nombre: string;
    nombres: string;
    apellidos: string | null;
    correo: string | null;
    esPropietario: boolean;
    esAdminPlataforma: boolean;
    debeCambiarClave: boolean;
  };
  sucursal: {
    id: string;
    codigo: string;
    nombre: string;
    zonaHoraria: string;
  } | null;
  rol: {
    id: string;
    nombre: string;
  } | null;
  /** Códigos de permiso efectivos → valor ("true", "20", "TODAS"). */
  permisos: Record<string, string>;
  /** Sucursales activas a las que el usuario puede cambiar. */
  sucursalesDisponibles: SucursalDisponible[];
}
