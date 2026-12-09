import { z } from 'zod';
import { codigoSchema, nombreCosaSchema, textoLibreSchema } from './campos.schema.js';
import { idSchema } from './comunes.schema.js';

/** Ajustes de la sucursal de la sesión (solo el propietario). */

export const MAX_TOLERANCIA_ARQUEO = 9999.99;
export const MAX_MINUTOS_CORTESIA = 60;
export const PARAMETRO_MINUTOS_CORTESIA = 'minutos_cortesia';

const dosDecimales = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;

/** Texto opcional: vacío se guarda como nulo. */
export const textoOpcionalSchema = (max: number) =>
  textoLibreSchema
    .pipe(z.string().max(max, `Máximo ${max} caracteres`))
    .transform((v) => (v === '' ? null : v))
    .nullable();

/** "HH:mm" en formato de 24 horas. */
export const horaSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Escribe la hora como HH:mm');

/** Admite fijos escritos con espacios y guiones, como "3 336-4521". Vacío se guarda como nulo. */
export const telefonoSucursalSchema = z
  .string()
  .trim()
  .max(30)
  .regex(/^[0-9 ()+-]*$/, 'Solo números, espacios y guiones')
  .transform((v) => (v === '' ? null : v))
  .nullable();

/**
 * Código de sucursal al crear o editar desde el listado: 3 a 5 letras.
 * También admite dígitos para no rechazar códigos ya usados, como P3K.
 */
export const codigoSucursalGestionSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.string().regex(/^[A-Z0-9]{3,5}$/, 'De 3 a 5 letras'));

/** Datos de una sucursal (alta y edición). Los parámetros operativos no van aquí. */
export const datosSucursalSchema = z.strictObject({
  codigo: codigoSucursalGestionSchema,
  nombre: nombreCosaSchema.pipe(z.string().min(2, 'Mínimo 2 caracteres').max(120)),
  direccion: textoOpcionalSchema(200),
  ciudad: textoOpcionalSchema(80),
  telefono: telefonoSucursalSchema,
});

export type DatosSucursal = z.infer<typeof datosSucursalSchema>;

export interface SucursalDatos extends DatosSucursal {
  id: string;
}

/** Caja con turno abierto: lo que muestra la tarjeta de la sucursal. */
export interface CajaAbiertaResumen {
  codigo: string;
  nombre: string;
  cajero: string;
}

/** Resumen de una sucursal para el tablero del propietario. */
export interface ResumenSucursal {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  ciudad: string | null;
  telefono: string | null;
  ventasHoy: number;
  mesasEnUso: number;
  mesasTotal: number;
  efectivoEnCaja: number;
  porCobrar: number;
  cajaAbierta: CajaAbiertaResumen | null;
}

export interface TotalesSucursales {
  ventasHoy: number;
  mesasEnUso: number;
  mesasTotal: number;
  porCobrar: number;
  cajasAbiertas: number;
  sucursales: number;
}

/** GET /sucursales */
export interface ListadoSucursales {
  sucursales: ResumenSucursal[];
  totales: TotalesSucursales;
}

export const actualizarSucursalSchema = z.strictObject({
  codigo: codigoSchema.pipe(z.string().max(20, 'Máximo 20 caracteres')),
  nombre: nombreCosaSchema.pipe(z.string().min(2, 'Mínimo 2 caracteres').max(120)),
  direccion: textoOpcionalSchema(200),
  ciudad: textoOpcionalSchema(80),
  telefono: telefonoSucursalSchema,
  municipio: textoOpcionalSchema(80),
  toleranciaArqueo: z
    .number()
    .min(0, 'No puede ser negativa')
    .max(MAX_TOLERANCIA_ARQUEO)
    .refine(dosDecimales, 'Máximo 2 decimales'),
  minutosCortesia: z.number().int().min(0).max(MAX_MINUTOS_CORTESIA, `Máximo ${MAX_MINUTOS_CORTESIA} minutos`),
  corteJornada: horaSchema,
});

export type ActualizarSucursal = z.infer<typeof actualizarSucursalSchema>;

export interface SucursalDetalle extends ActualizarSucursal {
  id: string;
  zonaHoraria: string;
}

/**
 * Logo y nombre comercial del negocio (la organización, no una sucursal).
 * Se cambian desde el lobby; el ingreso, el lobby y el menú lateral los muestran.
 */
export const marcaNegocioSchema = z.strictObject({
  nombreComercial: nombreCosaSchema.pipe(z.string().min(2, 'Mínimo 2 caracteres').max(120, 'Máximo 120 caracteres')),
  /** Imagen subida de la organización; nulo vuelve al logo por defecto */
  logoId: idSchema.nullable(),
});

export type GuardarMarcaNegocio = z.infer<typeof marcaNegocioSchema>;

/** GET /organizacion/marca */
export interface MarcaNegocio extends GuardarMarcaNegocio {
  /** URL para mostrar el logo (`/api/v1/archivos/:id`), o nulo si usa el de por defecto */
  logoUrl: string | null;
}
