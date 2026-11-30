import { z } from 'zod';
import { idSchema } from './comunes.schema.js';

export const ESTADOS_BARRA = ['PENDIENTE', 'LISTO', 'ENTREGADO'] as const;
export type EstadoBarraApi = (typeof ESTADOS_BARRA)[number];

export const EVENTOS_BARRA = {
  cambio: 'barra:cambio',
} as const;

export interface ItemBarraLinea {
  id: string;
  productoId: string | null;
  descripcion: string;
  cantidad: number;
  estado: EstadoBarraApi;
  imagenUrl: string | null;
  pedidoEn: string;
  listoEn: string | null;
  entregadoEn: string | null;
}

export interface PedidoBarra {
  cuentaId: string;
  /** Ej. «Pool 3» o «Mostrador 42» */
  destino: string;
  nota: string | null;
  pedidoEn: string;
  cargadoPor: string;
  items: ItemBarraLinea[];
}

export interface ListaBarra {
  ahoraServidor: string;
  pedidos: PedidoBarra[];
}

export const marcarCategoriaBarraSchema = z.strictObject({
  vaABarra: z.boolean(),
});

export type MarcarCategoriaBarra = z.infer<typeof marcarCategoriaBarraSchema>;

export const itemCuentaBarraSchema = z.strictObject({
  estadoBarra: z.enum(ESTADOS_BARRA).nullable(),
});