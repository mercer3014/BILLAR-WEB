import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const LADO = 64;

/** Miniatura PNG de ~64 px para incrustar en Excel. */
export async function miniaturaDesdeRuta(absoluta: string): Promise<Buffer | null> {
  try {
    const original = await readFile(absoluta);
    return sharp(original).resize(LADO, LADO, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  } catch {
    return null;
  }
}

/** Resuelve la ruta en disco de la imagen de producto (subida o demo). */
export function rutaAbsolutaImagenProducto(
  rutaRelativa: string,
  directorioSubidas: string,
  cwd = process.cwd(),
): string {
  if (rutaRelativa.startsWith('/demo/')) {
    return join(resolve(cwd, '..', 'frontend', 'public'), ...rutaRelativa.slice(1).split('/'));
  }
  return join(resolve(cwd, directorioSubidas), rutaRelativa.replace(/\\/g, '/'));
}