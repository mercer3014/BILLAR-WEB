import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { LADO_MAXIMO, procesarImagen } from '../../src/utils/procesar-imagen.js';

/** Foto de prueba con ruido (se comprime como una foto real, no como un color plano). */
async function fotoPrueba(ancho: number, alto: number, formato: 'png' | 'jpeg'): Promise<Buffer> {
  const pixeles = Buffer.alloc(ancho * alto * 3);
  for (let i = 0; i < pixeles.length; i++) pixeles[i] = (i * 37 + (i >> 7) * 11) % 256;
  const img = sharp(pixeles, { raw: { width: ancho, height: alto, channels: 3 } }).blur(1.5);
  return formato === 'png' ? img.png().toBuffer() : img.jpeg({ quality: 95 }).toBuffer();
}

describe('procesarImagen (compresión al subir)', () => {
  it('convierte un PNG grande a WebP, lo reduce al lado máximo y pesa mucho menos', async () => {
    const png = await fotoPrueba(3000, 2000, 'png');
    const r = await procesarImagen(png, 'image/png');
    expect(r.mime).toBe('image/webp');
    expect(Math.max(r.ancho!, r.alto!)).toBe(LADO_MAXIMO);
    expect(r.buffer.length).toBeLessThan(png.length / 3);
    expect((await sharp(r.buffer).metadata()).format).toBe('webp');
  });

  it('no agranda imágenes chicas y comprime un JPEG', async () => {
    const jpg = await fotoPrueba(400, 300, 'jpeg');
    const r = await procesarImagen(jpg, 'image/jpeg');
    expect([r.ancho, r.alto]).toEqual([400, 300]);
    expect(r.buffer.length).toBeLessThan(jpg.length);
  });

  it('quita los metadatos (EXIF) de la foto', async () => {
    const conExif = await sharp(await fotoPrueba(200, 200, 'jpeg'))
      .withExif({ IFD0: { Copyright: 'privado' } })
      .jpeg()
      .toBuffer();
    const r = await procesarImagen(conExif, 'image/jpeg');
    expect((await sharp(r.buffer).metadata()).exif).toBeUndefined();
  });
});
