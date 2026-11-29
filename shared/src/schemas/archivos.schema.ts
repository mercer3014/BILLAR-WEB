import { z } from 'zod';
import { idSchema } from './comunes.schema.js';

/** Contexto en el que se sube o lista una imagen. Define el permiso exigido en la API. */
export const USOS_ARCHIVO = ['producto', 'mesa', 'sucursal'] as const;
export type UsoArchivo = (typeof USOS_ARCHIVO)[number];

export const usoArchivoSchema = z.enum(USOS_ARCHIVO);

export const listarArchivosSchema = z.strictObject({
  uso: usoArchivoSchema,
});

export type ListarArchivos = z.infer<typeof listarArchivosSchema>;

export interface ArchivoSubido {
  id: string;
  tipoMime: string;
  tamanoBytes: number;
  ancho: number | null;
  alto: number | null;
  /** Ruta relativa en el almacén o pública de demo (`/demo/...`). */
  ruta: string;
  /** URL para mostrar en el navegador (`/api/v1/archivos/:id` o ruta pública). */
  imagenUrl: string;
  nombreOriginal: string | null;
  creadoEn: string;
}

export interface ArchivoListado {
  id: string;
  ruta: string;
  imagenUrl: string;
  nombreOriginal: string | null;
  creadoEn: string;
}