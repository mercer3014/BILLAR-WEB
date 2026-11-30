import { describe, expect, it } from 'vitest';
import { crearVentaMostradorSchema } from '../src/schemas/ventas.schema.js';

describe('crearVentaMostradorSchema', () => {
  const base = { items: [{ productoId: '01950000-0000-7000-8000-000000000800', cantidad: 1 }] };

  it('rechaza productos repetidos', () => {
    const r = crearVentaMostradorSchema.safeParse({
      items: [
        { productoId: '01950000-0000-7000-8000-000000000800', cantidad: 1 },
        { productoId: '01950000-0000-7000-8000-000000000800', cantidad: 2 },
      ],
    });
    expect(r.success).toBe(false);
  });

  it('acepta hasta 50 ítems', () => {
    const items = Array.from({ length: 50 }, (_, i) => ({
      productoId: `01950000-0000-7000-8000-${String(i).padStart(12, '0')}`,
      cantidad: 1,
    }));
    expect(crearVentaMostradorSchema.safeParse({ items }).success).toBe(true);
  });

  it('acepta nota y clave opcionales', () => {
    expect(
      crearVentaMostradorSchema.safeParse({ ...base, nota: 'Para llevar', claveIdempotencia: 'abcdefgh' }).success,
    ).toBe(true);
  });
});