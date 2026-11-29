interface ImagenProcesada {
  buffer: Buffer;
  mime: string;
  ancho: number | null;
  alto: number | null;
}

/** Redimensiona con sharp si está disponible; si no, devuelve el buffer original. */
export async function procesarImagen(buf: Buffer, tipoOriginal: string): Promise<ImagenProcesada> {
  try {
    const cargar = new Function('m', 'return import(m)') as (m: string) => Promise<{ default: SharpFn }>;
    const { default: sharp } = await cargar('sharp');
    const base = sharp(buf, { failOn: 'none' }).rotate();
    const salida = await base
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    return {
      buffer: salida.data,
      mime: 'image/webp',
      ancho: salida.info.width,
      alto: salida.info.height,
    };
  } catch {
    return { buffer: buf, mime: tipoOriginal, ancho: null, alto: null };
  }
}

type SharpFn = (input: Buffer, opts?: { failOn?: string }) => SharpPipeline;

interface SharpPipeline {
  rotate: () => SharpPipeline;
  resize: (opts: object) => SharpPipeline;
  webp: (opts: object) => SharpPipeline;
  toBuffer: (opts: { resolveWithObject: true }) => Promise<{ data: Buffer; info: { width: number; height: number } }>;
}