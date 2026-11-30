import { z } from 'zod';
import { textoLibreSchema } from './campos.schema.js';
import { idSchema, paginacionSchema, type RespuestaPaginada } from './comunes.schema.js';
import { claveIdempotenciaSchema, MAX_CANTIDAD_ITEM, type EstadoCuentaApi } from './cuentas.schema.js';

/** Contratos de ventas de mostrador (sin mesa). */

export const itemVentaMostradorSchema = z.strictObject({
  productoId: idSchema,
  cantidad: z.number().int().min(1).max(MAX_CANTIDAD_ITEM),
});

export const crearVentaMostradorSchema = z
  .strictObject({
    items: z.array(itemVentaMostradorSchema).min(1, 'Agrega al menos un producto').max(50),
    clienteId: idSchema.optional(),
    nota: textoLibreSchema.pipe(z.string().max(300)).optional(),
    claveIdempotencia: claveIdempotenciaSchema.optional(),
  })
  .superRefine((d, ctx) => {
    const vistos = new Set<string>();
    for (const [i, fila] of d.items.entries()) {
      if (vistos.has(fila.productoId)) {
        ctx.addIssue({ code: 'custom', path: ['items', i, 'productoId'], message: 'Producto repetido' });
      }
      vistos.add(fila.productoId);
    }
  });

export const listarVentasMostradorSchema = paginacionSchema
  .extend({
    desde: z.iso.datetime({ offset: true }).optional(),
    hasta: z.iso.datetime({ offset: true }).optional(),
    estado: z.enum(['ABIERTA', 'COBRADA', 'CREDITO', 'ANULADA']).optional(),
  })
  .refine((d) => !(d.desde && d.hasta) || d.desde <= d.hasta, {
    path: ['hasta'],
    message: 'La fecha final debe ser posterior a la inicial',
  });

export type ItemVentaMostrador = z.infer<typeof itemVentaMostradorSchema>;
export type CrearVentaMostrador = z.infer<typeof crearVentaMostradorSchema>;
export type ListarVentasMostrador = z.infer<typeof listarVentasMostradorSchema>;

export interface FilaVentaMostrador {
  id: string;
  numero: number;
  /** Apertura de la cuenta */
  hora: string;
  itemsResumen: string;
  total: number;
  estado: EstadoCuentaApi;
  metodosPago: string[];
  cajero: string | null;
  cliente: string | null;
  cuentaOrigenNumero: number | null;
}

export type ListaVentasMostrador = RespuestaPaginada<FilaVentaMostrador>;