import { describe, expect, it } from 'vitest';
import { dividirCuentaSchema } from '../src/schemas/cuentas.schema.js';

const ID_A = '01950000-0000-7000-8000-000000000001';
const ID_B = '01950000-0000-7000-8000-000000000002';

describe('dividirCuentaSchema', () => {
  it('acepta ítems válidos y clave opcional', () => {
    expect(
      dividirCuentaSchema.safeParse({
        items: [{ itemId: ID_A, cantidad: 2 }],
        claveIdempotencia: 'clave-div-01',
      }).success,
    ).toBe(true);
  });

  it('rechaza lista vacía e ítems repetidos', () => {
    expect(dividirCuentaSchema.safeParse({ items: [] }).success).toBe(false);
    const repetido = dividirCuentaSchema.safeParse({
      items: [
        { itemId: ID_A, cantidad: 1 },
        { itemId: ID_A, cantidad: 2 },
      ],
    });
    expect(repetido.success).toBe(false);
    if (!repetido.success) {
      expect(repetido.error.issues.some((i) => i.message === 'Ítem repetido')).toBe(true);
    }
  });

  it('rechaza cantidad cero o con más de 3 decimales', () => {
    expect(dividirCuentaSchema.safeParse({ items: [{ itemId: ID_B, cantidad: 0 }] }).success).toBe(false);
    expect(dividirCuentaSchema.safeParse({ items: [{ itemId: ID_B, cantidad: 1.0001 }] }).success).toBe(false);
  });
});