import sharp from 'sharp';

export interface ImagenProcesada {
  buffer: Buffer;
  mime: string;
  ancho: number | null;
  alto: number | null;
}

/** Lado máximo: suficiente para tarjetas, detalle y tablets/TV sin guardar fotos de cámara de 4000 px. */
export const LADO_MAXIMO = 1600;
/** Calidad WebP: 80 es visualmente casi idéntica al original y pesa una fracción de un JPEG/PNG. */
export const CALIDAD_WEBP = 80;

/**
 * Comprime toda imagen subida: corrige la orientación de la cámara, la reduce a LADO_MAXIMO
 * sin agrandarla, la convierte a WebP y quita los metadatos (EXIF, GPS). Si el resultado
 * pesara más que el original (p. ej. un WebP ya optimizado), se conserva el original.
 */
export async function procesarImagen(buf: Buffer, tipoOriginal: string): Promise<ImagenProcesada> {
  const entrada = sharp(buf, { failOn: 'error', limitInputPixels: 50_000_000 }).rotate();
  const { data, info } = await entrada
    .resize({ width: LADO_MAXIMO, height: LADO_MAXIMO, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: CALIDAD_WEBP, alphaQuality: 90, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });

  if (tipoOriginal === 'image/webp' && data.length >= buf.length) {
    const meta = await sharp(buf).metadata();
    return { buffer: buf, mime: 'image/webp', ancho: meta.width ?? null, alto: meta.height ?? null };
  }
  return { buffer: data, mime: 'image/webp', ancho: info.width, alto: info.height };
}
