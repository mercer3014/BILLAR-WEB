import { z } from 'zod';
import type { ModalidadTiempo } from '../rules/tarifa.rule.js';
import { textoLibreSchema } from './campos.schema.js';
import { idSchema } from './comunes.schema.js';

/**
 * Contratos del flujo de mesa: abrir, consumo, pausas y cobro.
 * El navegador nunca envía precios ni el tiempo: los calcula el servidor.
 */

export const MAX_JUGADORES = 50;
export const MAX_MINUTOS_CONTRATADOS = 1440;
export const MAX_CANTIDAD_ITEM = 999;
export const MAX_REFERENCIA_PAGO = 80;

/** Métodos que todavía no se pueden usar al cobrar: necesitan cliente o autorización. */
export const METODOS_PAGO_NO_DISPONIBLES: readonly string[] = ['FIADO', 'CORTESIA'];

export const abrirMesaSchema = z
  .strictObject({
    modalidad: z.enum(['LIBRE', 'FIJO']),
    minutosContratados: z.number().int().min(1).max(MAX_MINUTOS_CONTRATADOS).nullish(),
    jugadores: z.number().int().min(1).max(MAX_JUGADORES).nullish(),
  })
  .refine((d) => d.modalidad !== 'FIJO' || d.minutosContratados != null, {
    path: ['minutosContratados'],
    message: 'Indica los minutos',
  });

/** Cuenta de consumo en una mesa que no cobra tiempo. */
export const crearCuentaSchema = z.strictObject({ mesaId: idSchema });

export const agregarItemSchema = z.strictObject({
  productoId: idSchema,
  cantidad: z.number().int().min(1).max(MAX_CANTIDAD_ITEM),
});

export const anularItemSchema = z.strictObject({
  motivo: textoLibreSchema.pipe(z.string().min(3, 'Escribe el motivo')),
});

export const claveIdempotenciaSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,80}$/, 'Clave de cobro inválida');

const dosDecimales = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
const importeSchema = z.number().min(0).max(9_999_999.99).refine(dosDecimales, 'Máximo 2 decimales');

export const pagoCuentaSchema = z.strictObject({
  metodoPagoId: idSchema,
  monto: importeSchema.positive().optional(),
  /** Efectivo entregado por el cliente; el cambio lo calcula el servidor */
  montoRecibido: importeSchema.positive().optional(),
  referencia: textoLibreSchema.pipe(z.string().max(MAX_REFERENCIA_PAGO)).optional(),
});

export const cobrarCuentaSchema = z.strictObject({
  pagos: z.array(pagoCuentaSchema).max(10),
  /** Total que vio el cajero. Si el servidor calcula otro, no se cobra (no se confía en él para cobrar). */
  totalEsperado: importeSchema.optional(),
  /** También puede llegar en la cabecera `Idempotency-Key` */
  claveIdempotencia: claveIdempotenciaSchema.optional(),
});

export const buscarProductosSchema = z.object({
  buscar: z.string().trim().max(100).optional(),
  categoria: z
    .union([z.literal(''), idSchema])
    .optional()
    .transform((v) => v || undefined),
});

export type AbrirMesa = z.infer<typeof abrirMesaSchema>;
export type CrearCuenta = z.infer<typeof crearCuentaSchema>;
export type AgregarItem = z.infer<typeof agregarItemSchema>;
export type AnularItem = z.infer<typeof anularItemSchema>;
export type PagoCuenta = z.infer<typeof pagoCuentaSchema>;
export type CobrarCuenta = z.infer<typeof cobrarCuentaSchema>;
export type BuscarProductos = z.infer<typeof buscarProductosSchema>;

// ---------------------------------------------------------------------------
// Respuestas de la API
// ---------------------------------------------------------------------------

export type EstadoCuentaApi = 'ABIERTA' | 'COBRADA' | 'CREDITO' | 'ANULADA';
export type EstadoSesionMesaApi = 'EN_JUEGO' | 'PAUSADA' | 'FINALIZADA' | 'ANULADA';

export interface ProductoCatalogo {
  id: string;
  codigo: string;
  nombre: string;
  precio: number;
  controlaStock: boolean;
  /** null si el producto no controla stock (preparados, servicios) */
  stock: number | null;
  categoria: { id: string; nombre: string };
  imagen: string | null;
}

export interface MetodoPagoDisponible {
  id: string;
  codigo: string;
  nombre: string;
  afectaEfectivo: boolean;
  requiereReferencia: boolean;
  disponibleAlCobrar: boolean;
}

export interface ItemCuentaDetalle {
  id: string;
  tipo: 'PRODUCTO' | 'TIEMPO' | 'SERVICIO';
  productoId: string | null;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  agregadoEn: string;
}

export interface PartidaCuentaDetalle {
  sesionId: string;
  estado: EstadoSesionMesaApi;
  modalidad: ModalidadTiempo;
  minutosContratados: number | null;
  jugadores: number | null;
  iniciaEn: string;
  minutosJugados: number;
  minutosCobrados: number;
  monto: number;
  minutosExcedidos: number;
}

export interface PagoCuentaDetalle {
  id: string;
  metodo: { codigo: string; nombre: string };
  monto: number;
  montoRecibido: number | null;
  cambio: number;
  /** Efectivo nace CONFIRMADO; QR y tarjeta, PENDIENTE hasta verificarlos */
  estado: 'PENDIENTE' | 'CONFIRMADO' | 'RECHAZADO' | 'REVERTIDO';
  referencia: string | null;
  fecha: string;
}

/** GET /cuentas/:id — con la cuenta abierta, el tiempo está calculado en `ahoraServidor`. */
export interface DetalleCuenta {
  id: string;
  numero: number;
  estado: EstadoCuentaApi;
  origen: 'MESA' | 'MOSTRADOR';
  mesa: { id: string; codigo: string; nombre: string } | null;
  abiertaEn: string;
  cerradaEn: string | null;
  ahoraServidor: string;
  /** Solo ítems activos */
  items: ItemCuentaDetalle[];
  partidas: PartidaCuentaDetalle[];
  pagos: PagoCuentaDetalle[];
  totales: { tiempo: number; consumo: number; descuento: number; total: number; pagado: number; saldo: number };
}

export interface ResultadoCuentaCreada {
  cuentaId: string;
  mesaId: string;
  numero: number;
}

export interface ResultadoAbrirMesa extends ResultadoCuentaCreada {
  sesionId: string;
}

export interface ResultadoSesionMesa {
  sesionId: string;
  mesaId: string;
  estado: EstadoSesionMesaApi;
}

export interface ResultadoCobro {
  cuentaId: string;
  numero: number;
  mesaId: string | null;
  total: number;
  cambio: number;
  pagos: PagoCuentaDetalle[];
  cobradaEn: string;
}
