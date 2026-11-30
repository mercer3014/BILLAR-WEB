import { z } from 'zod';
import type { VentaMetodo } from './caja.schema.js';
import { idSchema } from './comunes.schema.js';
import type { ReporteMermas } from './mermas.schema.js';

export const PRESETS_RANGO_REPORTE = ['hoy', 'ayer', '7dias', 'mes', 'personalizado'] as const;
export type PresetRangoReporte = (typeof PRESETS_RANGO_REPORTE)[number];

const fechaDiaSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD');

export const filtroReportesSchema = z
  .strictObject({
    desde: fechaDiaSchema,
    hasta: fechaDiaSchema,
    /** Ausente o `todas`: consolidado según el alcance del permiso */
    sucursalId: z.union([idSchema, z.literal('todas')]).optional(),
  })
  .refine((d) => d.desde <= d.hasta, {
    path: ['hasta'],
    message: 'La fecha final no puede ser anterior a la inicial',
  })
  .refine((d) => {
    const ms = new Date(`${d.hasta}T12:00:00.000Z`).getTime() - new Date(`${d.desde}T12:00:00.000Z`).getTime();
    return ms <= 366 * 86_400_000;
  }, { path: ['hasta'], message: 'El rango no puede superar un año' });

export const SECCIONES_EXPORTAR = ['ventas', 'mesas', 'productos', 'turnos', 'mermas', 'completo'] as const;
export type SeccionExportarReporte = (typeof SECCIONES_EXPORTAR)[number];

export const exportarReportesSchema = z
  .strictObject({
    desde: fechaDiaSchema,
    hasta: fechaDiaSchema,
    sucursalId: z.union([idSchema, z.literal('todas')]).optional(),
    seccion: z.enum(SECCIONES_EXPORTAR).default('completo'),
  })
  .refine((d) => d.desde <= d.hasta, {
    path: ['hasta'],
    message: 'La fecha final no puede ser anterior a la inicial',
  })
  .refine((d) => {
    const ms = new Date(`${d.hasta}T12:00:00.000Z`).getTime() - new Date(`${d.desde}T12:00:00.000Z`).getTime();
    return ms <= 366 * 86_400_000;
  }, { path: ['hasta'], message: 'El rango no puede superar un año' });

export type FiltroReportes = z.infer<typeof filtroReportesSchema>;
export type ExportarReportes = z.infer<typeof exportarReportesSchema>;

export interface FilaTiempoConsumo {
  tiempo: number;
  consumo: number;
}

export interface ResumenAnulaciones {
  cantidad: number;
  monto: number;
}

export interface FilaMesaReporte {
  mesaId: string;
  codigo: string;
  nombre: string;
  tipo: string;
  minutosJugados: number;
  facturacion: number;
}

export interface FilaTipoMesaReporte {
  tipo: string;
  minutosJugados: number;
  facturacion: number;
}

export interface FilaProductoReporte {
  productoId: string;
  codigo: string;
  nombre: string;
  cantidad: number;
  venta: number;
  costo: number;
  margen: number;
}

export interface FilaStockValorizado {
  productoId: string;
  codigo: string;
  nombre: string;
  stock: number;
  costoUnitario: number;
  valor: number;
}

export interface FilaTurnoReporte {
  turnoId: string;
  numero: number;
  sucursal: string;
  cajero: string;
  fechaOperativa: string;
  diferencia: number | null;
  sangrias: number;
  estadoArqueo: string | null;
}

export interface ReporteVentas {
  ventas: VentaMetodo[];
  totalConfirmado: number;
  totalPendiente: number;
  totalBruto: number;
  tiempoConsumo: FilaTiempoConsumo;
  descuentos: number;
  anulaciones: ResumenAnulaciones;
  cantidadCobros: number;
}

export interface ReporteMesas {
  porMesa: FilaMesaReporte[];
  porTipo: FilaTipoMesaReporte[];
  /** Minutos acumulados por día de la semana (0=domingo) y hora (0–23) */
  heatmap: number[][];
}

export interface ReporteProductos {
  masVendidos: FilaProductoReporte[];
  stockValorizado: FilaStockValorizado[];
  totalStockValorizado: number;
}

export interface ReporteTurnos {
  cierres: FilaTurnoReporte[];
  totalSangrias: number;
}

export interface ReporteResumen {
  desde: string;
  hasta: string;
  sucursales: { id: string; nombre: string }[];
  ventas: ReporteVentas;
  mesas: ReporteMesas;
  productos: ReporteProductos;
  turnos: ReporteTurnos;
  mermas: ReporteMermas;
}