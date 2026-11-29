import { z } from 'zod';
import { idSchema } from './comunes.schema.js';

export const estadoFisicoMesaSchema = z.enum(['ACTIVA', 'MANTENIMIENTO', 'INACTIVA']);

/** Mayor entero que admite una columna `integer` de PostgreSQL. */
export const ENTERO_MAXIMO = 2_147_483_647;

const colorInsigniaSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const crearMesaSchema = z.object({
  /** Opcional: el dispositivo puede generar el UUID v7 (operación sin internet) */
  id: idSchema.optional(),
  codigo: z.string().trim().min(1).max(10),
  nombre: z.string().trim().min(1).max(60),
  descripcion: z.string().trim().max(120).nullish(),
  tipoMesaId: idSchema,
  zonaId: idSchema.nullish(),
  tarifaId: idSchema.nullish(),
  capacidad: z.number().int().min(1).max(50).nullish(),
  colorInsignia: colorInsigniaSchema.default('#0B0B0B'),
  imagenId: idSchema.nullish(),
  recorteImagen: z.object({ x: z.number(), y: z.number(), zoom: z.number().min(1).max(4) }).nullish(),
});

export const actualizarMesaSchema = crearMesaSchema.omit({ id: true }).partial().extend({
  /** Sin valor por defecto: un PATCH parcial no debe tocar el color */
  colorInsignia: colorInsigniaSchema.optional(),
  estadoFisico: estadoFisicoMesaSchema.optional(),
  /** Control de concurrencia optimista */
  version: z.number().int().min(1).max(ENTERO_MAXIMO),
});

export const ordenarMesasSchema = z.object({
  orden: z.array(z.object({ id: idSchema, orden: z.number().int().min(0).max(ENTERO_MAXIMO) })).min(1).max(500),
});

export type CrearMesa = z.infer<typeof crearMesaSchema>;
export type ActualizarMesa = z.infer<typeof actualizarMesaSchema>;
export type OrdenarMesas = z.infer<typeof ordenarMesasSchema>;
