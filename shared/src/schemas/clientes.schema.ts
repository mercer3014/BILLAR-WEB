import { z } from 'zod';
import {
  complementoSchema,
  correoSchema,
  documentoAlfanumericoSchema,
  documentoSchema,
  nombreCosaSchema,
  textoLibreSchema,
} from './campos.schema.js';
import { idSchema, montoSchema } from './comunes.schema.js';
import { claveIdempotenciaSchema, MAX_REFERENCIA_PAGO } from './cuentas.schema.js';

/** Contratos de clientes: búsqueda, CRUD, estado de cuenta y cobro de fiado. */

export const tipoClienteSchema = z.enum(['PERSONA', 'GRUPO', 'EMPRESA']);
export type TipoClienteApi = z.infer<typeof tipoClienteSchema>;

export const tipoDocumentoClienteSchema = z.enum(['CI', 'NIT', 'PASAPORTE', 'CEX', 'OTRO']);
export type TipoDocumentoClienteApi = z.infer<typeof tipoDocumentoClienteSchema>;

/** Teléfono boliviano de 8 dígitos (celulares 6/7 y fijos con código de departamento 2/3/4). */
export const telefonoBoliviaSchema = z
  .string()
  .trim()
  .regex(/^[2-7]\d{7}$/, 'Teléfono de 8 dígitos');

const notasClienteSchema = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .max(500, 'Máximo 500 caracteres')
      .regex(/^[^<>{}\\\u0000-\u001F\u007F]*$/u, 'Hay caracteres no permitidos'),
  );

const razonSocialSchema = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, ' '))
  .pipe(
    z
      .string()
      .min(1, 'Requerido')
      .max(160, 'Máximo 160 caracteres')
      .regex(/^[0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ .,\-/()#ºª&]+$/u, 'Hay caracteres no permitidos'),
  );

const nombreClienteSchema = nombreCosaSchema.pipe(
  z.string().min(2, 'Mínimo 2 caracteres').max(120, 'Máximo 120 caracteres'),
);

/** Normaliza cadenas vacías a null antes de validar campos opcionales. */
const vacioANull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

const telefonoOpcional = z.preprocess(vacioANull, telefonoBoliviaSchema.nullish());
const correoOpcional = z.preprocess(vacioANull, correoSchema.nullish());
const numeroDocumentoBruto = z.preprocess(vacioANull, z.string().trim().nullish());

function validarNumeroDocumento(
  tipo: z.infer<typeof tipoDocumentoClienteSchema> | null | undefined,
  numero: string | null | undefined,
  ctx: z.RefinementCtx,
  path: string,
) {
  if (numero == null || numero === '') return;
  const alfanumerico = tipo === 'PASAPORTE' || tipo === 'CEX' || tipo === 'OTRO';
  const esquema = alfanumerico ? documentoAlfanumericoSchema : documentoSchema;
  const ok = esquema.safeParse(numero);
  if (!ok.success) {
    ctx.addIssue({ code: 'custom', path: [path], message: ok.error.issues[0]?.message ?? 'Documento inválido' });
  }
}
const complementoOpcional = z.preprocess(vacioANull, complementoSchema.nullish());
const razonSocialOpcional = z.preprocess(vacioANull, razonSocialSchema.nullish());
const notasOpcional = z.preprocess(vacioANull, notasClienteSchema.nullish());

export const buscarClientesSchema = z.object({
  buscar: z.string().trim().max(100).optional(),
});

export type BuscarClientes = z.infer<typeof buscarClientesSchema>;

export const crearClienteSchema = z
  .strictObject({
    tipo: tipoClienteSchema.default('PERSONA'),
    nombre: nombreClienteSchema,
    telefono: telefonoOpcional,
    correo: correoOpcional,
    tipoDocumento: tipoDocumentoClienteSchema.nullish(),
    numeroDocumento: numeroDocumentoBruto,
    complemento: complementoOpcional,
    razonSocial: razonSocialOpcional,
    limiteCredito: montoSchema.default(0),
    notas: notasOpcional,
  })
  .superRefine((d, ctx) => {
    if (d.complemento && !d.numeroDocumento) {
      ctx.addIssue({
        code: 'custom',
        path: ['numeroDocumento'],
        message: 'Indica el número de documento para usar complemento',
      });
    }
    if (d.numeroDocumento && !d.tipoDocumento) {
      ctx.addIssue({
        code: 'custom',
        path: ['tipoDocumento'],
        message: 'Elige el tipo de documento',
      });
    }
    validarNumeroDocumento(d.tipoDocumento, d.numeroDocumento, ctx, 'numeroDocumento');
  });

export const actualizarClienteSchema = z
  .strictObject({
    tipo: tipoClienteSchema.optional(),
    nombre: nombreClienteSchema.optional(),
    telefono: telefonoOpcional,
    correo: correoOpcional,
    tipoDocumento: tipoDocumentoClienteSchema.nullish(),
    numeroDocumento: numeroDocumentoBruto,
    complemento: complementoOpcional,
    razonSocial: razonSocialOpcional,
    limiteCredito: montoSchema.optional(),
    notas: notasOpcional,
  })
  .superRefine((d, ctx) => {
    if (d.complemento && d.numeroDocumento === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['numeroDocumento'],
        message: 'Indica el número de documento para usar complemento',
      });
    }
    if (d.numeroDocumento && d.tipoDocumento === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['tipoDocumento'],
        message: 'Elige el tipo de documento',
      });
    }
    validarNumeroDocumento(d.tipoDocumento, d.numeroDocumento, ctx, 'numeroDocumento');
  });

export const cobrarFiadoSchema = z.strictObject({
  /** Si se omite, el abono se aplica de la cuenta más antigua a la más reciente */
  cuentaId: idSchema.optional(),
  metodoPagoId: idSchema,
  monto: montoSchema.positive('Indica un monto mayor que cero'),
  /** Efectivo entregado por el cliente (opcional; si falta, se asume exacto) */
  montoRecibido: montoSchema.positive().optional(),
  referencia: textoLibreSchema.pipe(z.string().max(MAX_REFERENCIA_PAGO)).optional(),
  claveIdempotencia: claveIdempotenciaSchema.optional(),
});

export type CrearCliente = z.infer<typeof crearClienteSchema>;
export type ActualizarCliente = z.infer<typeof actualizarClienteSchema>;
export type CobrarFiado = z.infer<typeof cobrarFiadoSchema>;

// ---------------------------------------------------------------------------
// Respuestas de la API
// ---------------------------------------------------------------------------

/** Resumen usado en el buscador del salón al fiar una cuenta. */
export interface ClienteCredito {
  id: string;
  nombre: string;
  telefono: string | null;
  documento: string | null;
  limiteCredito: number;
  /** Lo que debe de cuentas fiadas */
  saldoPendiente: number;
  /** Lo que todavía se le puede fiar */
  disponible: number;
}

/** Ficha completa del cliente (extiende ClienteCredito para mantener compatibilidad con GET /clientes). */
export interface ClienteDetalle extends ClienteCredito {
  tipo: TipoClienteApi;
  correo: string | null;
  tipoDocumento: TipoDocumentoClienteApi | null;
  numeroDocumento: string | null;
  complemento: string | null;
  razonSocial: string | null;
  notas: string | null;
  cuentasPendientes: number;
  creadoEn: string;
}

export interface PagoFiadoDetalle {
  id: string;
  cuentaId: string;
  cuentaNumero: number;
  metodo: { codigo: string; nombre: string };
  monto: number;
  estado: 'PENDIENTE' | 'CONFIRMADO' | 'RECHAZADO' | 'REVERTIDO';
  esCobroDeFiado: boolean;
  referencia: string | null;
  fecha: string;
}

export interface CuentaFiadaPendiente {
  id: string;
  numero: number;
  mesa: string | null;
  abiertaEn: string;
  cerradaEn: string | null;
  total: number;
  totalPagado: number;
  saldo: number;
  pagos: PagoFiadoDetalle[];
}

export interface CuentaHistorialCliente {
  id: string;
  numero: number;
  estado: 'ABIERTA' | 'COBRADA' | 'CREDITO' | 'ANULADA';
  mesa: string | null;
  abiertaEn: string;
  cerradaEn: string | null;
  total: number;
  totalPagado: number;
  saldo: number;
  items: { descripcion: string; cantidad: number; subtotal: number }[];
}

export interface EstadoCuentaCliente {
  cliente: ClienteDetalle;
  saldoTotal: number;
  disponible: number;
  cuentasPendientes: CuentaFiadaPendiente[];
  historial: CuentaHistorialCliente[];
}

export interface CuentaAfectadaFiado {
  cuentaId: string;
  numero: number;
  aplicado: number;
  saldoRestante: number;
  estado: 'COBRADA' | 'CREDITO';
}

export interface ResultadoCobroFiado {
  clienteId: string;
  clienteNombre: string;
  montoCobrado: number;
  cambio: number;
  saldoAnterior: number;
  saldoRestante: number;
  pagos: PagoFiadoDetalle[];
  cuentasAfectadas: CuentaAfectadaFiado[];
}

export const EVENTOS_CLIENTES = {
  cambio: 'clientes:cambio',
} as const;
