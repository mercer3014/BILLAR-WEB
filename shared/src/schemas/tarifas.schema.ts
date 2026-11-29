import { z } from 'zod';
import { franjasSolapadas } from '../rules/franjas.rule.js';
import type { ModalidadTarifa } from '../rules/tarifa.rule.js';
import { nombreCosaSchema } from './campos.schema.js';
import { ENTERO_MAXIMO } from './mesas.schema.js';
import { horaSchema } from './sucursal.schema.js';

/** Alta y edición de tarifas con sus franjas horarias. */

export const MAX_FRANJAS_TARIFA = 24;
export const MAX_PRECIO_TARIFA = 999_999.99;
export const MAX_MINUTOS_BLOQUE = 240;
export const MAX_MINUTOS_MINIMO = 720;
export const MAX_REDONDEO_TARIFA = 100;

const dosDecimales = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
const importe = (max: number) =>
  z.number().min(0, 'No puede ser negativo').max(max, 'Demasiado grande').refine(dosDecimales, 'Máximo 2 decimales');

export const franjaTarifaSchema = z.strictObject({
  nombre: nombreCosaSchema.pipe(z.string().max(40, 'Máximo 40 caracteres')),
  diasSemana: z
    .array(z.number().int().min(1).max(7))
    .min(1, 'Elige al menos un día')
    .max(7)
    .refine((dias) => new Set(dias).size === dias.length, 'Hay días repetidos'),
  horaInicio: horaSchema,
  horaFin: horaSchema,
  precioHora: importe(MAX_PRECIO_TARIFA),
});

const datosTarifaSchema = z.strictObject({
  nombre: nombreCosaSchema.pipe(z.string().max(60, 'Máximo 60 caracteres')),
  modalidad: z.enum(['POR_HORA', 'PAQUETE', 'SIN_TIEMPO']),
  minutosBloque: z.number().int().min(1, 'Mínimo 1 minuto').max(MAX_MINUTOS_BLOQUE),
  minutosTolerancia: z.number().int().min(0).max(MAX_MINUTOS_BLOQUE),
  minutosMinimo: z.number().int().min(0).max(MAX_MINUTOS_MINIMO),
  redondeo: importe(MAX_REDONDEO_TARIFA),
  precioPaquete: importe(MAX_PRECIO_TARIFA).nullable(),
  minutosPaquete: z.number().int().min(1).max(1440).nullable(),
  franjas: z.array(franjaTarifaSchema).max(MAX_FRANJAS_TARIFA),
});

type DatosTarifa = z.infer<typeof datosTarifaSchema>;

function validarTarifa(d: DatosTarifa, ctx: z.RefinementCtx): void {
  const error = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });

  // Con tolerancia igual o mayor que el bloque nunca se llegaría a cobrar el bloque siguiente
  if (d.minutosTolerancia >= d.minutosBloque) {
    error('minutosTolerancia', 'La tolerancia debe ser menor que el bloque');
  }
  if (d.modalidad === 'PAQUETE') {
    if (d.precioPaquete === null) error('precioPaquete', 'Escribe el precio del paquete');
    if (d.minutosPaquete === null) error('minutosPaquete', 'Escribe la duración del paquete');
  }
  if (d.modalidad !== 'SIN_TIEMPO' && d.franjas.length === 0) {
    error('franjas', 'Agrega al menos una franja con su precio');
  }
  const choque = franjasSolapadas(d.franjas);
  if (choque) {
    const [a, b] = choque;
    error('franjas', `Las franjas "${d.franjas[a]!.nombre}" y "${d.franjas[b]!.nombre}" se solapan`);
  }
}

export const crearTarifaSchema = datosTarifaSchema.superRefine(validarTarifa);

export const actualizarTarifaSchema = datosTarifaSchema
  .extend({ version: z.number().int().min(1).max(ENTERO_MAXIMO) })
  .superRefine(validarTarifa);

export const cambiarEstadoTarifaSchema = z.strictObject({
  estado: z.enum(['ACTIVO', 'INACTIVO']),
  version: z.number().int().min(1).max(ENTERO_MAXIMO),
});

export type CrearTarifa = z.infer<typeof crearTarifaSchema>;
export type ActualizarTarifa = z.infer<typeof actualizarTarifaSchema>;
export type CambiarEstadoTarifa = z.infer<typeof cambiarEstadoTarifaSchema>;

export interface TarifaDetalle {
  id: string;
  nombre: string;
  modalidad: ModalidadTarifa;
  minutosBloque: number;
  minutosTolerancia: number;
  minutosMinimo: number;
  redondeo: number;
  precioPaquete: number | null;
  minutosPaquete: number | null;
  estado: 'ACTIVO' | 'INACTIVO';
  version: number;
  /** Mesas en servicio que la usan */
  mesas: number;
  franjas: CrearTarifa['franjas'];
}
