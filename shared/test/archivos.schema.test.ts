import { describe, expect, it } from 'vitest';
import { listarArchivosSchema, usoArchivoSchema } from '../src/schemas/archivos.schema.js';

describe('archivos.schema', () => {
  it('acepta usos conocidos', () => {
    for (const uso of ['producto', 'mesa', 'sucursal'] as const) {
      expect(usoArchivoSchema.parse(uso)).toBe(uso);
      expect(listarArchivosSchema.parse({ uso }).uso).toBe(uso);
    }
  });

  it('rechaza uso inválido', () => {
    expect(listarArchivosSchema.safeParse({ uso: 'factura' }).success).toBe(false);
  });
});