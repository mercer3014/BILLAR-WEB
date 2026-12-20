import { z } from 'zod';
import { idSchema } from './comunes.schema.js';

/** Consulta de la bitácora (solo lectura). Las fechas son días del local, ambas incluidas. */

const nombreTecnico = z
  .string()
  .max(60)
  .regex(/^[a-z0-9_]+$/, 'Filtro no válido');

const dia = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Fecha no válida');

export const filtrosBitacoraSchema = z
  .strictObject({
    usuarioId: idSchema.optional(),
    modulo: nombreTecnico.optional(),
    accion: nombreTecnico.optional(),
    entidad: nombreTecnico.optional(),
    /** Busca en la descripción del evento (p. ej. «Venta N.º 9», el nombre de un producto) */
    buscar: z.string().trim().max(80).optional(),
    desde: dia.optional(),
    hasta: dia.optional(),
    pagina: z.coerce.number().int().min(1).max(100_000).default(1),
    porPagina: z.coerce.number().int().min(1).max(100).default(25),
  })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, {
    path: ['hasta'],
    message: 'La fecha final es anterior a la inicial',
  });

export type FiltrosBitacora = z.infer<typeof filtrosBitacoraSchema>;

export const filtrosBitacoraOpcionesSchema = z
  .strictObject({
    desde: dia.optional(),
    hasta: dia.optional(),
  })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, {
    path: ['hasta'],
    message: 'La fecha final es anterior a la inicial',
  });

export type FiltrosBitacoraOpciones = z.infer<typeof filtrosBitacoraOpcionesSchema>;

export interface EntradaBitacora {
  id: string;
  fecha: string;
  usuario: string | null;
  modulo: string;
  accion: string;
  entidad: string | null;
  /** Id del registro afectado (cuenta, producto, mesa…) */
  entidadId: string | null;
  descripcion: string | null;
  datosAntes: unknown;
  datosDespues: unknown;
  ip: string | null;
  /** Sucursal donde pasó; null en eventos de toda la organización */
  sucursal: string | null;
  /** Navegador o equipo desde el que se hizo (agente de usuario) */
  dispositivo: string | null;
}

export interface OpcionesBitacora {
  usuarios: Array<{ id: string; nombre: string }>;
  modulos: string[];
  acciones: string[];
  entidades: string[];
}
