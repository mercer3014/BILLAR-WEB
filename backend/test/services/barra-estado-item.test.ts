import { describe, expect, it } from 'vitest';
import { estadoBarraAlCrear, estadoBarraAlDividir } from '../../src/utils/estado-barra-item.js';

describe('estado barra al crear ítem', () => {
  it('producto va_a_barra nace PENDIENTE', () => {
    expect(estadoBarraAlCrear(true)).toEqual({ estado_barra: 'PENDIENTE' });
  });

  it('producto normal queda null', () => {
    expect(estadoBarraAlCrear(false)).toEqual({ estado_barra: null });
  });

  it('división conserva el estado del original', () => {
    const base = {
      estado_barra: 'LISTO' as const,
      listo_en: new Date(),
      entregado_en: null,
      listo_por_id: 'u1',
    };
    expect(estadoBarraAlDividir(base).estado_barra).toBe('LISTO');
  });
});