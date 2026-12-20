import { z } from 'zod';
import { nombreCosaSchema } from './campos.schema.js';
import { idSchema } from './comunes.schema.js';
import { ENTERO_MAXIMO } from './mesas.schema.js';

/** Zonas del salón y los datos que necesita la pantalla de ajustes de mesas. */

const nombreZona = nombreCosaSchema.pipe(z.string().max(60, 'Máximo 60 caracteres'));

export const crearZonaSchema = z.strictObject({ nombre: nombreZona });

export const actualizarZonaSchema = z
  .strictObject({ nombre: nombreZona.optional(), estado: z.enum(['ACTIVO', 'INACTIVO']).optional() })
  .refine((d) => d.nombre !== undefined || d.estado !== undefined, 'No hay cambios');

export const ordenarZonasSchema = z.strictObject({
  orden: z
    .array(z.strictObject({ id: idSchema, orden: z.number().int().min(0).max(ENTERO_MAXIMO) }))
    .min(1)
    .max(100),
});

export type CrearZona = z.infer<typeof crearZonaSchema>;
export type ActualizarZona = z.infer<typeof actualizarZonaSchema>;
export type OrdenarZonas = z.infer<typeof ordenarZonasSchema>;

export interface ZonaDetalle {
  id: string;
  nombre: string;
  orden: number;
  estado: 'ACTIVO' | 'INACTIVO';
  /** Mesas (activas o no) que están en la zona */
  mesas: number;
}

export interface TipoMesaOpcion {
  id: string;
  codigo: string;
  nombre: string;
  cobraTiempo: boolean;
}

/**
 * Tipos de mesa (Pool, Snooker, Carambola, Consumo…). Son de la organización:
 * se comparten entre sucursales. `cobraTiempo` en falso = mesa de solo consumo, sin reloj.
 */
const nombreTipoMesa = nombreCosaSchema.pipe(z.string().min(2, 'Mínimo 2 caracteres').max(60, 'Máximo 60 caracteres'));

export const crearTipoMesaSchema = z.strictObject({
  nombre: nombreTipoMesa,
  cobraTiempo: z.boolean(),
});

export const actualizarTipoMesaSchema = z
  .strictObject({
    nombre: nombreTipoMesa.optional(),
    cobraTiempo: z.boolean().optional(),
    estado: z.enum(['ACTIVO', 'INACTIVO']).optional(),
  })
  .refine((d) => d.nombre !== undefined || d.cobraTiempo !== undefined || d.estado !== undefined, 'No hay cambios');

export type CrearTipoMesa = z.infer<typeof crearTipoMesaSchema>;
export type ActualizarTipoMesa = z.infer<typeof actualizarTipoMesaSchema>;

/** Fila de `GET /tipos-mesa/gestion`: incluye los inactivos y cuántas mesas lo usan. */
export interface TipoMesaDetalle extends TipoMesaOpcion {
  estado: 'ACTIVO' | 'INACTIVO';
  /** Mesas (no eliminadas) de toda la organización con este tipo */
  mesas: number;
}

/** Fila de `GET /mesas` (mismos nombres que devuelve la API desde el nivel 1). */
export interface MesaAdministrada {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  capacidad: number | null;
  color_insignia: string;
  orden: number;
  estado_fisico: 'ACTIVA' | 'MANTENIMIENTO' | 'INACTIVA';
  version: number;
  zona: { id: string; nombre: string } | null;
  tipo_mesa: { id: string; codigo: string; nombre: string; cobra_tiempo: boolean };
  tarifa: { id: string; nombre: string } | null;
  imagen_id: string | null;
}
