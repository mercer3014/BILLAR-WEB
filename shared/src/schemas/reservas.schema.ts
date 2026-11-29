import { z } from 'zod';
import { nombreCosaSchema, textoLibreSchema } from './campos.schema.js';
import { telefonoBoliviaSchema } from './clientes.schema.js';
import { idSchema, montoSchema } from './comunes.schema.js';
import { MAX_REFERENCIA_PAGO } from './cuentas.schema.js';

/** Contratos del módulo de reservas: agenda por día, crear, editar, cancelar, no-show y seña opcional. */

export const MAX_DURACION_RESERVA_MS = 24 * 60 * 60_000;
export const MAX_PERSONAS_RESERVA = 50;

export const estadoReservaSchema = z.enum(['PENDIENTE', 'CONFIRMADA', 'CUMPLIDA', 'CANCELADA', 'NO_ASISTIO']);
export type EstadoReservaApi = z.infer<typeof estadoReservaSchema>;

const vacioANull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

const contactoReservaSchema = nombreCosaSchema.pipe(
  z.string().min(2, 'Mínimo 2 caracteres').max(120, 'Máximo 120 caracteres'),
);
const telefonoReservaOpcional = z.preprocess(vacioANull, telefonoBoliviaSchema.nullish());
const notasReservaOpcional = z.preprocess(vacioANull, textoLibreSchema.pipe(z.string().max(300)).nullish());
const fechaHoraIsoSchema = z.iso.datetime({ offset: true, message: 'Fecha y hora inválidas' });

export const listarReservasSchema = z.object({
  /** Día en formato AAAA-MM-DD (zona horaria de la sucursal); si falta, usa hoy */
  fecha: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (AAAA-MM-DD)')
    .optional(),
});

export const senaReservaSchema = z.strictObject({
  monto: montoSchema.positive('La seña debe ser mayor que cero'),
  metodoPagoId: idSchema,
  montoRecibido: montoSchema.positive().optional(),
  referencia: textoLibreSchema.pipe(z.string().max(MAX_REFERENCIA_PAGO)).optional(),
});

function validarRangoHorario(
  iniciaEn: string | undefined,
  terminaEn: string | undefined,
  ctx: z.RefinementCtx,
): void {
  if (!iniciaEn || !terminaEn) return;
  const inicio = Date.parse(iniciaEn);
  const fin = Date.parse(terminaEn);
  if (Number.isNaN(inicio) || Number.isNaN(fin)) return;
  if (fin <= inicio) {
    ctx.addIssue({
      code: 'custom',
      path: ['terminaEn'],
      message: 'La hora de fin debe ser posterior al inicio',
    });
  } else if (fin - inicio > MAX_DURACION_RESERVA_MS) {
    ctx.addIssue({
      code: 'custom',
      path: ['terminaEn'],
      message: 'La reserva no puede durar más de 24 horas',
    });
  }
}

export const crearReservaSchema = z
  .strictObject({
    mesaId: idSchema,
    clienteId: idSchema.nullish(),
    nombreContacto: contactoReservaSchema,
    telefonoContacto: telefonoReservaOpcional,
    iniciaEn: fechaHoraIsoSchema,
    terminaEn: fechaHoraIsoSchema,
    personas: z.number().int().min(1, 'Mínimo 1 persona').max(MAX_PERSONAS_RESERVA).nullish(),
    estado: z.enum(['PENDIENTE', 'CONFIRMADA']).default('PENDIENTE'),
    notas: notasReservaOpcional,
    sena: senaReservaSchema.optional(),
  })
  .superRefine((d, ctx) => {
    validarRangoHorario(d.iniciaEn, d.terminaEn, ctx);
  });

export const actualizarReservaSchema = z
  .strictObject({
    mesaId: idSchema.optional(),
    clienteId: idSchema.nullish(),
    nombreContacto: contactoReservaSchema.optional(),
    telefonoContacto: telefonoReservaOpcional,
    iniciaEn: fechaHoraIsoSchema.optional(),
    terminaEn: fechaHoraIsoSchema.optional(),
    personas: z.number().int().min(1, 'Mínimo 1 persona').max(MAX_PERSONAS_RESERVA).nullish(),
    estado: z.enum(['PENDIENTE', 'CONFIRMADA']).optional(),
    notas: notasReservaOpcional,
  })
  .superRefine((d, ctx) => {
    validarRangoHorario(d.iniciaEn, d.terminaEn, ctx);
  });

export type ListarReservas = z.infer<typeof listarReservasSchema>;
export type SenaReserva = z.infer<typeof senaReservaSchema>;
export type CrearReserva = z.infer<typeof crearReservaSchema>;
export type ActualizarReserva = z.infer<typeof actualizarReservaSchema>;

// ---------------------------------------------------------------------------
// Respuestas de la API
// ---------------------------------------------------------------------------

export interface MesaAgendaReserva {
  id: string;
  codigo: string;
  nombre: string;
  zona: string | null;
  cobraTiempo: boolean;
  estadoFisico: string;
}

export interface ReservaDetalle {
  id: string;
  mesa: { id: string; codigo: string; nombre: string; zona: string | null; cobraTiempo: boolean };
  cliente: { id: string; nombre: string; telefono: string | null } | null;
  nombreContacto: string;
  telefonoContacto: string | null;
  iniciaEn: string;
  terminaEn: string;
  personas: number | null;
  montoSena: number;
  estado: EstadoReservaApi;
  notas: string | null;
  registradaPor: string;
  creadoEn: string;
}

export interface AgendaReservasDia {
  fecha: string;
  zonaHoraria: string;
  mesas: MesaAgendaReserva[];
  reservas: ReservaDetalle[];
}

export const EVENTOS_RESERVAS = {
  cambio: 'reservas:cambio',
} as const;
