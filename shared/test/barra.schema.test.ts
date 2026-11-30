import { describe, expect, it } from 'vitest';
import { ESTADOS_BARRA, EVENTOS_BARRA, itemCuentaBarraSchema, marcarCategoriaBarraSchema } from '../src/schemas/barra.schema.js';

describe('barra.schema', () => {
  it('eventos y estados de barra', () => {
    expect(EVENTOS_BARRA.cambio).toBe('barra:cambio');
    expect(ESTADOS_BARRA).toEqual(['PENDIENTE', 'LISTO', 'ENTREGADO']);
  });

  it('marca categoría', () => {
    expect(marcarCategoriaBarraSchema.safeParse({ vaABarra: true }).success).toBe(true);
    expect(marcarCategoriaBarraSchema.safeParse({}).success).toBe(false);
  });

  it('estado de ítem', () => {
    expect(itemCuentaBarraSchema.safeParse({ estadoBarra: null }).success).toBe(true);
    expect(itemCuentaBarraSchema.safeParse({ estadoBarra: 'LISTO' }).success).toBe(true);
  });
});