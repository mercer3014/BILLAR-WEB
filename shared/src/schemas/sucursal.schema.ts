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

export const actualizarSucursalSchema = z.strictObject({
  codigo: codigoSchema.pipe(z.string().max(20, 'Máximo 20 caracteres')),
  nombre: nombreCosaSchema.pipe(z.string().min(2, 'Mínimo 2 caracteres').max(120)),
  direccion: textoOpcionalSchema(200),
  ciudad: textoOpcionalSchema(80),
  /** Admite fijos escritos con espacios y guiones, como "3 336-4521" */
  telefono: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9 ()+-]*$/, 'Solo números, espacios y guiones')
    .transform((v) => (v === '' ? null : v))
    .nullable(),
  municipio: textoOpcionalSchema(80),
  imagenId: idSchema.nullable(),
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
  /** Ruta pública de la foto actual */
  imagen: string | null;
  imagenUrl: string | null;
}

export interface FotoDisponible {
  id: string;
  ruta: string;
  nombre: string | null;
}
