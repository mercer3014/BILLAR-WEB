import { z } from 'zod';
import type { EstadoDiferencia } from '../rules/caja.rule.js';
import { textoLibreSchema } from './campos.schema.js';
import { idSchema } from './comunes.schema.js';
import { claveIdempotenciaSchema } from './cuentas.schema.js';

/**
 * Contratos del módulo de caja: apertura, movimientos, arqueo ciego, cierre y reportes X/Z.
 * El navegador envía cantidades de billetes y monedas; los totales los calcula el servidor.
 */

export const MAX_CANTIDAD_DENOMINACION = 9999;
export const MAX_MONTO_CAJA = 9_999_999.99;
export const MAX_CONCEPTO_CAJA = 200;
export const MAX_COMENTARIO_CIERRE = 300;

/** Clave de `parametro_sucursal` con la diferencia de arqueo aceptada sin aprobación (Bs). */
export const PARAMETRO_TOLERANCIA_ARQUEO = 'tolerancia_arqueo';
export const TOLERANCIA_ARQUEO_POR_DEFECTO = 5;

export const CLASES_MOVIMIENTO_CAJA = ['SANGRIA', 'INGRESO', 'EGRESO'] as const;
export type ClaseMovimientoCaja = (typeof CLASES_MOVIMIENTO_CAJA)[number];

export type TipoMovimientoCajaApi =
  | 'INGRESO_DUENO'
  | 'INGRESO_PROPINA'
  | 'INGRESO_OTRO'
  | 'GASTO_MENOR'
  | 'PAGO_PROVEEDOR'
  | 'ADELANTO'
  | 'SANGRIA_SALIDA'
  | 'SANGRIA_ENTRADA'
  | 'DEPOSITO_BANCO'
  | 'AJUSTE_REDONDEO';

/** Tipos de movimiento que se pueden registrar a mano en cada clase. */
export const TIPOS_MOVIMIENTO_POR_CLASE: Record<ClaseMovimientoCaja, readonly TipoMovimientoCajaApi[]> = {
  SANGRIA: ['SANGRIA_SALIDA'],
  INGRESO: ['INGRESO_DUENO', 'INGRESO_PROPINA', 'INGRESO_OTRO'],
  EGRESO: ['GASTO_MENOR', 'PAGO_PROVEEDOR', 'ADELANTO'],
};

const dosDecimales = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
const importeSchema = z.number().min(0).max(MAX_MONTO_CAJA).refine(dosDecimales, 'Máximo 2 decimales');

export const lineaConteoSchema = z.strictObject({
  denominacionId: idSchema,
  cantidad: z.number().int().min(0).max(MAX_CANTIDAD_DENOMINACION),
});

export const conteoSchema = z
  .array(lineaConteoSchema)
  .max(40)
  .refine((l) => new Set(l.map((x) => x.denominacionId)).size === l.length, 'Hay denominaciones repetidas');

export const abrirTurnoSchema = z.strictObject({
  conteo: conteoSchema,
  /** Si la sucursal tiene varias cajas; sin él se usa la de mostrador */
  cajaId: idSchema.optional(),
  observacion: textoLibreSchema.optional(),
});

export const crearMovimientoCajaSchema = z
  .strictObject({
    clase: z.enum(CLASES_MOVIMIENTO_CAJA),
    motivoId: idSchema.optional(),
    monto: importeSchema.positive('El monto debe ser mayor que cero'),
    concepto: textoLibreSchema.pipe(z.string().min(3, 'Escribe el concepto').max(MAX_CONCEPTO_CAJA)),
    /** También puede llegar en la cabecera `Idempotency-Key` */
    claveIdempotencia: claveIdempotenciaSchema.optional(),
  })
  .refine((d) => d.clase === 'SANGRIA' || d.motivoId !== undefined, {
    path: ['motivoId'],
    message: 'Elige el motivo',
  });

export const arquearTurnoSchema = z.strictObject({ conteo: conteoSchema });

export const cerrarTurnoSchema = z.strictObject({
  /** Arqueo que vio el cajero: si hay uno más nuevo no se cierra */
  arqueoId: idSchema.optional(),
  /** Efectivo que queda en la gaveta para el siguiente turno */
  fondoSiguiente: importeSchema,
  comentario: textoLibreSchema.pipe(z.string().max(MAX_COMENTARIO_CIERRE)).optional(),
  claveIdempotencia: claveIdempotenciaSchema.optional(),
});

export type LineaConteo = z.infer<typeof lineaConteoSchema>;
export type AbrirTurno = z.infer<typeof abrirTurnoSchema>;
export type CrearMovimientoCaja = z.infer<typeof crearMovimientoCajaSchema>;
export type ArquearTurno = z.infer<typeof arquearTurnoSchema>;
export type CerrarTurno = z.infer<typeof cerrarTurnoSchema>;

/** Eventos de Socket.IO propios de la caja (misma sala de la sucursal que el salón). */
export const EVENTOS_CAJA = {
  cambio: 'caja:cambio', // payload: {} → volver a pedir /caja/turno-actual
} as const;

// ---------------------------------------------------------------------------
// Respuestas de la API
// ---------------------------------------------------------------------------

export interface DenominacionCaja {
  id: string;
  valor: number;
  tipo: 'BILLETE' | 'MONEDA';
  etiqueta: string;
}

export interface MotivoCaja {
  id: string;
  nombre: string;
  clase: ClaseMovimientoCaja;
  /** Por encima de este monto lo tiene que registrar alguien que aprueba diferencias */
  montoRequiereAutorizacion: number | null;
}

export interface CajaDisponible {
  id: string;
  codigo: string;
  nombre: string;
  fondoEstandar: number;
  /** Fondo que dejó el último turno cerrado en esta caja */
  fondoAnterior: number | null;
}

export interface CuentaAbiertaTurno {
  id: string;
  numero: number;
  mesa: string | null;
}

export interface MovimientoCajaDetalle {
  id: string;
  clase: ClaseMovimientoCaja;
  tipo: TipoMovimientoCajaApi;
  direccion: 'ENTRADA' | 'SALIDA';
  monto: number;
  concepto: string;
  motivo: string | null;
  registradoPor: string;
  autorizadoPor: string | null;
  fecha: string;
  anulado: boolean;
}

export interface TotalPagos {
  cantidad: number;
  total: number;
}

/** Cobros de un método: lo confirmado y lo que falta verificar (QR, tarjeta, transferencia). */
export interface VentaMetodo {
  codigo: string;
  nombre: string;
  esEfectivo: boolean;
  confirmado: TotalPagos;
  pendiente: TotalPagos;
}

/** Pago sin verificar: no es efectivo y no entra al esperado de la caja. */
export interface PagoPendienteTurno {
  id: string;
  cuentaNumero: number;
  mesa: string | null;
  metodo: string;
  monto: number;
  referencia: string | null;
  fecha: string;
}

export interface EfectivoCaja {
  fondoInicial: number;
  cobros: number;
  ingresos: number;
  egresos: number;
  sangrias: number;
  esperado: number;
}

export interface ResumenTurnoCaja {
  id: string;
  numero: number;
  estado: 'ABIERTO' | 'EN_ARQUEO';
  caja: { id: string; nombre: string; fondoEstandar: number };
  cajero: { id: string; nombre: string };
  abiertoEn: string;
  /** Día contable de la jornada (AAAA-MM-DD) */
  fechaOperativa: string;
  fondoInicial: number;
  /** Cuentas cobradas en este turno */
  cantidadCobros: number;
  cuentasAbiertas: CuentaAbiertaTurno[];
  movimientos: MovimientoCajaDetalle[];
  /** Lo cobrado que no es efectivo y todavía no se verificó */
  pendientes: PagoPendienteTurno[];
  /** Solo con el permiso `caja.ver_esperado`: sin él, el arqueo es ciego */
  esperado?: { efectivo: EfectivoCaja; ventas: VentaMetodo[] };
}

export interface TurnoActualRespuesta {
  turno: ResumenTurnoCaja | null;
  /** Cajas donde se puede abrir un turno */
  cajas: CajaDisponible[];
}

export interface ResultadoArqueo {
  arqueoId: string;
  version: number;
  contado: number;
  diferencia: number;
  estado: EstadoDiferencia;
  dentroTolerancia: boolean;
  tolerancia: number;
  /** false: la diferencia necesita a alguien con `caja.aprobar_diferencia` */
  puedeCerrar: boolean;
  /** Solo con el permiso `caja.ver_esperado` */
  esperado?: number;
}

export interface LineaConteoDetalle {
  etiqueta: string;
  valor: number;
  cantidad: number;
  subtotal: number;
}

export interface CierreReporte {
  contado: number;
  diferencia: number;
  estado: EstadoDiferencia;
  dentroTolerancia: boolean;
  tolerancia: number;
  fondoSiguiente: number;
  /** Contado menos el fondo que queda: lo que sale de la gaveta */
  aRetirar: number;
  conteo: LineaConteoDetalle[];
  /** Más de uno significa que se volvió a contar */
  conteosRealizados: number;
  cerradoPor: string;
  aprobadoPor: string | null;
  comentario: string | null;
  /** Huella del contenido del reporte */
  huella: string;
}

/** Reporte X (corte parcial, no cierra) y Z (cierre del turno). No son documentos fiscales. */
export interface ReporteCaja {
  tipo: 'X' | 'Z';
  negocio: string;
  sucursal: string;
  caja: string;
  turno: {
    numero: number;
    cajero: string;
    fechaOperativa: string;
    abiertoEn: string;
    cerradoEn: string | null;
  };
  emitidoEn: string;
  emitidoPor: string;
  cantidadCobros: number;
  ventas: VentaMetodo[];
  totalConfirmado: number;
  totalPendiente: number;
  pendientes: PagoPendienteTurno[];
  movimientos: MovimientoCajaDetalle[];
  efectivo: EfectivoCaja;
  cuentasAbiertas: number;
  /** Costo valorizado de mermas registradas en este turno (no afecta el efectivo en gaveta). */
  mermasCosto: number;
  cierre: CierreReporte | null;
}

export interface ResultadoCierre {
  estado: 'CERRADO' | 'CERRADO_CON_DIFERENCIA';
  reporte: ReporteCaja;
}
