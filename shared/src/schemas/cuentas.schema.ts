import { z } from 'zod';
import type { TipoDescuentoApi } from '../rules/descuento.rule.js';
import type { ModalidadTiempo } from '../rules/tarifa.rule.js';
import { textoLibreSchema } from './campos.schema.js';
import { idSchema, montoSchema } from './comunes.schema.js';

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
    /** Reserva a cumplir al abrir la mesa (si falta, el servidor enlaza la vigente en ventana) */
    reservaId: idSchema.nullish(),
  })
  .refine((d) => d.modalidad !== 'FIJO' || d.minutosContratados != null, {
    path: ['minutosContratados'],
    message: 'Indica los minutos',
  });

/** Cuenta de consumo en una mesa que no cobra tiempo. */
export const crearCuentaSchema = z.strictObject({
  mesaId: idSchema,
  reservaId: idSchema.nullish(),
});

export const agregarItemSchema = z.strictObject({
  productoId: idSchema,
  cantidad: z.number().int().min(1).max(MAX_CANTIDAD_ITEM),
});

export const anularItemSchema = z.strictObject({
  motivo: textoLibreSchema.pipe(z.string().min(3, 'Escribe el motivo')),
});

/** Motivo que queda guardado en columnas de 200 a 300 caracteres. */
export const MAX_MOTIVO = 200;
const motivoSchema = textoLibreSchema.pipe(
  z.string().min(3, 'Escribe el motivo').max(MAX_MOTIVO, `Máximo ${MAX_MOTIVO} caracteres`),
);

export const anularCuentaSchema = z.strictObject({ motivo: motivoSchema });

export const descuentoSchema = z
  .strictObject({
    /** Sin ítem, el descuento es sobre toda la cuenta */
    itemId: idSchema.optional(),
    tipo: z.enum(['PORCENTAJE', 'MONTO']),
    valor: montoSchema.positive('Tiene que ser mayor que cero'),
    motivo: motivoSchema,
  })
  .refine((d) => d.tipo !== 'PORCENTAJE' || d.valor <= 100, { path: ['valor'], message: 'Máximo 100 %' });

export const traspasarSesionSchema = z.strictObject({
  mesaDestinoId: idSchema,
  motivo: textoLibreSchema.pipe(z.string().max(MAX_MOTIVO)).optional(),
});

/** Suma minutos al tiempo contratado (solo partida FIJO en curso). */
export const extenderTiempoSchema = z.strictObject({
  minutos: z.number().int().min(1).max(MAX_MINUTOS_CONTRATADOS),
});

export const rechazarPagoSchema = z.strictObject({ motivo: motivoSchema });

export const claveIdempotenciaSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,80}$/, 'Clave de cobro inválida');

export const pagoCuentaSchema = z.strictObject({
  metodoPagoId: idSchema,
  monto: montoSchema.positive().optional(),
  /** Efectivo entregado por el cliente; el cambio lo calcula el servidor */
  montoRecibido: montoSchema.positive().optional(),
  referencia: textoLibreSchema.pipe(z.string().max(MAX_REFERENCIA_PAGO)).optional(),
});

const cantidadDivisiónSchema = z
  .number()
  .positive('La cantidad debe ser mayor que cero')
  .max(MAX_CANTIDAD_ITEM)
  .refine((v) => Number(v.toFixed(3)) === v, 'Máximo 3 decimales');

export const itemDivisionSchema = z.strictObject({
  itemId: idSchema,
  cantidad: cantidadDivisiónSchema,
});

/** Mueve ítems de consumo a una cuenta nueva sin mesa (por cobrar). */
export const dividirCuentaSchema = z
  .strictObject({
    items: z.array(itemDivisionSchema).min(1, 'Elige al menos un ítem'),
    clienteId: idSchema.optional(),
    claveIdempotencia: claveIdempotenciaSchema.optional(),
  })
  .superRefine((d, ctx) => {
    const vistos = new Set<string>();
    for (const [i, fila] of d.items.entries()) {
      if (vistos.has(fila.itemId)) {
        ctx.addIssue({ code: 'custom', path: ['items', i, 'itemId'], message: 'Ítem repetido' });
      }
      vistos.add(fila.itemId);
    }
  });

export const cobrarCuentaSchema = z.strictObject({
  pagos: z.array(pagoCuentaSchema).max(10),
  /** Total que vio el cajero. Si el servidor calcula otro, no se cobra (no se confía en él para cobrar). */
  totalEsperado: montoSchema.optional(),
  /** Lo que los pagos no cubren queda a cuenta de este cliente (exige `cuentas.fiar`) */
  fiado: z.strictObject({ clienteId: idSchema }).optional(),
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

export type AnularCuenta = z.infer<typeof anularCuentaSchema>;
export type CrearDescuento = z.infer<typeof descuentoSchema>;
export type TraspasarSesion = z.infer<typeof traspasarSesionSchema>;
export type ExtenderTiempo = z.infer<typeof extenderTiempoSchema>;
export type RechazarPago = z.infer<typeof rechazarPagoSchema>;
export type AbrirMesa = z.infer<typeof abrirMesaSchema>;
export type CrearCuenta = z.infer<typeof crearCuentaSchema>;
export type AgregarItem = z.infer<typeof agregarItemSchema>;
export type AnularItem = z.infer<typeof anularItemSchema>;
export type PagoCuenta = z.infer<typeof pagoCuentaSchema>;
export type CobrarCuenta = z.infer<typeof cobrarCuentaSchema>;
export type DividirCuenta = z.infer<typeof dividirCuentaSchema>;
export type ItemDivision = z.infer<typeof itemDivisionSchema>;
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
  imagenUrl: string | null;
}

export interface MetodoPagoDisponible {
  id: string;
  codigo: string;
  nombre: string;
  afectaEfectivo: boolean;
  requiereReferencia: boolean;
  disponibleAlCobrar: boolean;
}

export type EstadoBarraItem = 'PENDIENTE' | 'LISTO' | 'ENTREGADO';

export interface ItemCuentaDetalle {
  id: string;
  tipo: 'PRODUCTO' | 'TIEMPO' | 'SERVICIO';
  productoId: string | null;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  /** Precio por cantidad, antes de descuentos */
  subtotal: number;
  /** Descuento aplicado a este ítem */
  descuento: number;
  agregadoEn: string;
  /** null si el producto no va a barra */
  estadoBarra: EstadoBarraItem | null;
}

export interface DescuentoDetalle {
  id: string;
  /** null: descuento sobre toda la cuenta */
  itemId: string | null;
  tipo: TipoDescuentoApi;
  /** Porcentaje o monto pedido */
  valor: number;
  /** Bs que descontó */
  monto: number;
  motivo: string;
  fecha: string;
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
  descuentos: DescuentoDetalle[];
  /** Solo cuando la cuenta se fio */
  cliente: { id: string; nombre: string } | null;
  totales: { tiempo: number; consumo: number; descuento: number; total: number; pagado: number; saldo: number };
  /** Presente si la cuenta salió de una división */
  cuentaOrigenNumero: number | null;
}

export interface ResultadoDividirCuenta {
  original: DetalleCuenta;
  nueva: DetalleCuenta;
}

export interface ResultadoCuentaCreada {
  cuentaId: string;
  mesaId: string;
  numero: number;
  reservaId?: string | null;
}

export interface ResultadoAbrirMesa extends ResultadoCuentaCreada {
  sesionId: string;
}

export interface ResultadoSesionMesa {
  sesionId: string;
  mesaId: string;
  estado: EstadoSesionMesaApi;
  /** Presente al extender tiempo contratado */
  minutosContratados?: number;
}

export interface ResultadoCobro {
  cuentaId: string;
  numero: number;
  mesaId: string | null;
  total: number;
  cambio: number;
  pagos: PagoCuentaDetalle[];
  cobradaEn: string;
  /** `CREDITO` cuando parte (o todo) quedó fiado */
  estado: 'COBRADA' | 'CREDITO';
  fiado: { clienteId: string; cliente: string; monto: number; deudaTotal: number } | null;
  /** Número del ticket (nota de venta) que quedó registrado */
  ticket: number;
}

export interface ResultadoCuentaAnulada {
  cuentaId: string;
  numero: number;
  mesaId: string | null;
}

export interface ResultadoTraspaso {
  sesionId: string;
  cuentaId: string;
  mesaOrigenId: string;
  mesaId: string;
}

/** Pago que no es efectivo y todavía no se verificó contra el banco. */
export interface PagoPorVerificar {
  id: string;
  cuentaId: string;
  cuentaNumero: number;
  mesa: string | null;
  metodo: string;
  monto: number;
  referencia: string | null;
  fecha: string;
  turnoNumero: number;
  registradoPor: string;
}

export interface ResultadoVerificacionPago {
  pagoId: string;
  estado: 'CONFIRMADO' | 'RECHAZADO';
  cuentaId: string;
  cuentaNumero: number;
  estadoCuenta: EstadoCuentaApi;
  /** Lo que queda por cobrar en la cuenta */
  saldo: number;
}

/** Cuenta abierta con saldo pendiente de cobro (mesa o mostrador). */
export interface CuentaPorCobrar {
  id: string;
  numero: number;
  origen: 'MESA' | 'MOSTRADOR';
  /** Mesa donde se jugó o consumió; null en mostrador puro */
  mesa: string | null;
  mesaId: string | null;
  saldo: number;
  abiertaEn: string;
  /** Observación de la cuenta o motivo del rechazo de pago */
  nota: string | null;
  cuentaOrigenNumero: number | null;
}
