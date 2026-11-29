import { z } from 'zod';

/** UUID (v7 generado en el dispositivo o en el servidor) */
export const idSchema = z.uuid();

/** Mayor importe que se acepta de un cliente en una sola cifra (Bs). */
export const MONTO_MAXIMO = 9_999_999.99;

/** Montos en bolivianos: no negativos, con 2 decimales como máximo y hasta `MONTO_MAXIMO`. */
export const montoSchema = z
  .number()
  .nonnegative('No puede ser negativo')
  .max(MONTO_MAXIMO, 'El monto es demasiado grande')
  // Exacto, sin márgenes: el número tiene que ser el mismo que sale al escribirlo con 2 decimales
  .refine((v) => Number(v.toFixed(2)) === v, 'Máximo 2 decimales');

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
