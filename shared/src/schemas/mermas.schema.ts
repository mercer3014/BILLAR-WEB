import { z } from 'zod';
import { textoLibreSchema } from './campos.schema.js';
import { idSchema } from './comunes.schema.js';
import type { TipoMovimientoInventarioApi, TipoProductoApi } from './inventario.schema.js';

/**
 * Contratos de mermas fuera de cuenta: rotura, cortesía, consumo del personal, vencido y otra.
 * El mismo esquema valida en navegador y en la API.
 */

export const CLASES_MERMA = ['ROTURA', 'CORTESIA', 'CONSUMO_PERSONAL', 'VENCIDO', 'OTRA'] as const;
export type ClaseMerma = (typeof CLASES_MERMA)[number];

export const ETIQUETA_CLASE_MERMA: Record<ClaseMerma, string> = {
  ROTURA: 'Rotura',
  CORTESIA: 'Cortesía',
  CONSUMO_PERSONAL: 'Consumo del personal',
  VENCIDO: 'Vencido',
  OTRA: 'Otra',
};

/** Tipo de movimiento en el kardex según la clase de merma. */
export const TIPO_MOVIMIENTO_POR_CLASE_MERMA: Record<ClaseMerma, 'MERMA' | 'CONSUMO_INTERNO'> = {
  ROTURA: 'MERMA',
  VENCIDO: 'MERMA',
  OTRA: 'MERMA',
  CORTESIA: 'CONSUMO_INTERNO',
  CONSUMO_PERSONAL: 'CONSUMO_INTERNO',
};

/** Eventos de Socket.IO para cambios de inventario/stock en la sucursal. */
export const EVENTOS_INVENTARIO = {
  cambio: 'inventario:cambio',
} as const;

const fechaDiaSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Fecha no válida');

export const registrarMermaSchema = z
  .strictObject({
    productoId: idSchema,
    cantidad: z.number().int().min(1, 'Mínimo 1').max(999_999),
    clase: z.enum(CLASES_MERMA),
    nota: textoLibreSchema.pipe(z.string().max(180, 'Máximo 180 caracteres')).nullish(),
  })
  .refine((d) => d.clase !== 'OTRA' || (typeof d.nota === 'string' && d.nota.trim().length >= 3), {
    path: ['nota'],
    message: 'Escribe una nota para explicar la merma',
  });

export const filtroMermasSchema = z
  .strictObject({
    desde: fechaDiaSchema.optional(),
    hasta: fechaDiaSchema.optional(),
    turnoId: idSchema.optional(),
    clase: z.enum(CLASES_MERMA).optional(),
  })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, {
    path: ['hasta'],
    message: 'La fecha final no puede ser anterior a la inicial',
  });

export type RegistrarMerma = z.infer<typeof registrarMermaSchema>;
export type FiltroMermas = z.infer<typeof filtroMermasSchema>;

const SET_CLASES_MERMA = new Set<string>(CLASES_MERMA);

/** Traduce una fila del kardex (actual o anterior a la migración) a una de las 5 clases visibles. */
export function normalizarClaseMerma(
  claseAjuste: string | null | undefined,
  tipo: TipoMovimientoInventarioApi | string,
  motivo?: string | null,
): ClaseMerma {
  if (claseAjuste && SET_CLASES_MERMA.has(claseAjuste)) {
    return claseAjuste as ClaseMerma;
  }
  if (claseAjuste === 'CONSUMO_INTERNO' || tipo === 'CONSUMO_INTERNO') {
    return 'CONSUMO_PERSONAL';
  }
  if (motivo?.trim().toLocaleLowerCase('es').startsWith('rotura')) {
    return 'ROTURA';
  }
  return 'OTRA';
}

// ---------------------------------------------------------------------------
// Respuestas de la API
// ---------------------------------------------------------------------------

export interface ProductoParaMerma {
  id: string;
  codigo: string;
  codigoBarras: string | null;
  nombre: string;
  tipo: TipoProductoApi;
  categoria: string;
  unidadAbreviatura: string;
  /** Stock disponible en unidades del producto (en combos: máximo armable con los componentes). */
  stock: number;
  /** Costo unitario valorizado (en combos/preparados: suma del costo de sus componentes). */
  costo: number;
  imagenUrl: string | null;
  /** Unidades vendidas recientemente (para ordenar los más vendidos primero). */
  vendidos: number;
}

export interface TotalMermaClase {
  clase: ClaseMerma;
  cantidadRegistros: number;
  unidades: number;
  costoTotal: number;
}

export interface FilaMerma {
  id: string;
  fecha: string;
  productoId: string;
  productoCodigo: string;
  productoNombre: string;
  unidadAbreviatura: string;
  cantidad: number;
  clase: ClaseMerma;
  costoUnitario: number;
  costoTotal: number;
  nota: string | null;
  usuario: string;
  turnoId: string | null;
  turnoNumero: number | null;
  sucursal?: string;
}

export interface TopProductoMerma {
  productoId: string;
  codigo: string;
  nombre: string;
  cantidad: number;
  costoTotal: number;
}

export interface RespuestaMermas {
  items: FilaMerma[];
  totalCosto: number;
  totalUnidades: number;
  totalRegistros: number;
  porClase: TotalMermaClase[];
}

export interface ResultadoMerma {
  id: string;
  productoId: string;
  productoNombre: string;
  cantidad: number;
  clase: ClaseMerma;
  tipo: 'MERMA' | 'CONSUMO_INTERNO';
  costoUnitario: number;
  costoTotal: number;
  stockRestante: number | null;
  turnoId: string | null;
  componentesDescontados: number;
}

export interface ReporteMermas {
  totalCosto: number;
  totalUnidades: number;
  totalRegistros: number;
  porClase: TotalMermaClase[];
  topProductos: TopProductoMerma[];
}
