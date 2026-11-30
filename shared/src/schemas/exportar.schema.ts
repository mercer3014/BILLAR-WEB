import { z } from 'zod';
import { buscarClientesSchema } from './clientes.schema.js';
import { buscarFichasSchema } from './inventario.schema.js';
import { idSchema } from './comunes.schema.js';
import { CLASES_MERMA } from './mermas.schema.js';

const nombreTecnicoExport = z
  .string()
  .max(60)
  .regex(/^[a-z0-9_]+$/, 'Filtro no válido');

const diaExport = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Fecha no válida');

export const exportarProductosSchema = buscarFichasSchema.extend({
  soloBajos: z
    .union([z.literal('1'), z.literal('true'), z.literal('0'), z.literal('false')])
    .optional()
    .transform((v) => (v === '1' || v === 'true' ? true : undefined)),
});

export type ExportarProductos = z.infer<typeof exportarProductosSchema>;

export const exportarClientesSchema = buscarClientesSchema;
export type ExportarClientes = z.infer<typeof exportarClientesSchema>;

export const exportarBitacoraSchema = z
  .strictObject({
    usuarioId: idSchema.optional(),
    accion: nombreTecnicoExport.optional(),
    entidad: nombreTecnicoExport.optional(),
    desde: diaExport.optional(),
    hasta: diaExport.optional(),
  })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, {
    path: ['hasta'],
    message: 'La fecha final es anterior a la inicial',
  });

export type ExportarBitacora = z.infer<typeof exportarBitacoraSchema>;

export const exportarKardexSchema = z.object({
  productoId: idSchema,
  limite: z.coerce.number().int().min(1).max(5000).optional(),
});

export type ExportarKardex = z.infer<typeof exportarKardexSchema>;

export const exportarMermasSchema = z
  .strictObject({
    desde: diaExport.optional(),
    hasta: diaExport.optional(),
    turnoId: idSchema.optional(),
    clase: z.enum(CLASES_MERMA).optional(),
    sucursalId: z.union([idSchema, z.literal('todas')]).optional(),
  })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, {
    path: ['hasta'],
    message: 'La fecha final es anterior a la inicial',
  });

export type ExportarMermas = z.infer<typeof exportarMermasSchema>;