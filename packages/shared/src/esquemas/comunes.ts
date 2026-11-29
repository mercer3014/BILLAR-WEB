import { z } from 'zod';

/** UUID (v7 generado en el dispositivo o en el servidor) */
export const idSchema = z.uuid();

/** Montos en bolivianos: hasta 2 decimales, no negativos */
export const montoSchema = z
  .number()
  .nonnegative()
  .max(9_999_999_999.99)
  .refine((v) => Math.round(v * 100) === Number((v * 100).toFixed(0)), 'Máximo 2 decimales');

export const pinSchema = z.string().regex(/^\d{4,6}$/, 'El PIN debe tener de 4 a 6 dígitos');

export const contrasenaSchema = z
  .string()
  .min(10, 'Mínimo 10 caracteres')
  .max(128)
  .regex(/[A-Za-z]/, 'Debe tener letras')
  .regex(/\d/, 'Debe tener números');

export const paginacionSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(200).default(25),
  buscar: z.string().trim().max(100).optional(),
});

export type Paginacion = z.infer<typeof paginacionSchema>;

export interface RespuestaPaginada<T> {
  datos: T[];
  total: number;
  pagina: number;
  porPagina: number;
}

/** Formato de error estándar de la API */
export interface ErrorApi {
  codigo: string;
  mensaje: string;
  detalles?: Record<string, string[]>;
}
