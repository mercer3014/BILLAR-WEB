import { describe, expect, it } from 'vitest';
import {
  CLASES_MERMA,
  PERMISOS,
  ROLES_INICIALES,
  filtroMermasSchema,
  normalizarClaseMerma,
  registrarMermaSchema,
} from '../src/index.js';

const PROD = '01950000-0000-7000-8000-000000000040';

describe('Mermas: esquemas y permisos', () => {
  it('incluye inventario.merma en el catálogo y en Cajero, Encargado y Dueño por defecto', () => {
    expect(PERMISOS.some((p) => p.codigo === 'inventario.merma')).toBe(true);
    expect(ROLES_INICIALES.Cajero['inventario.merma']).toBe('true');
    expect(ROLES_INICIALES.Encargado['inventario.merma']).toBe('true');
    expect(ROLES_INICIALES.Dueño['inventario.merma']).toBe('true');
  });

  it('acepta rotura, cortesía, consumo del personal y vencido sin nota', () => {
    for (const clase of ['ROTURA', 'CORTESIA', 'CONSUMO_PERSONAL', 'VENCIDO'] as const) {
      const r = registrarMermaSchema.safeParse({ productoId: PROD, cantidad: 2, clase });
      expect(r.success, clase).toBe(true);
    }
  });

  it('exige nota de al menos 3 caracteres cuando la clase es OTRA', () => {
    expect(registrarMermaSchema.safeParse({ productoId: PROD, cantidad: 1, clase: 'OTRA' }).success).toBe(false);
    expect(registrarMermaSchema.safeParse({ productoId: PROD, cantidad: 1, clase: 'OTRA', nota: '   ' }).success).toBe(false);
    expect(registrarMermaSchema.safeParse({ productoId: PROD, cantidad: 1, clase: 'OTRA', nota: 'ab' }).success).toBe(false);
    expect(
      registrarMermaSchema.safeParse({ productoId: PROD, cantidad: 1, clase: 'OTRA', nota: 'Derrame en barra' }).success,
    ).toBe(true);
  });

  it('valida el rango de fechas en el filtro de mermas', () => {
    expect(filtroMermasSchema.safeParse({ desde: '2026-11-01', hasta: '2026-11-30' }).success).toBe(true);
    expect(filtroMermasSchema.safeParse({ desde: '2026-11-30', hasta: '2026-11-01' }).success).toBe(false);
    expect(CLASES_MERMA).toEqual(['ROTURA', 'CORTESIA', 'CONSUMO_PERSONAL', 'VENCIDO', 'OTRA']);
  });

  it('normaliza clases actuales y movimientos históricos del kardex', () => {
    expect(normalizarClaseMerma('ROTURA', 'MERMA', null)).toBe('ROTURA');
    expect(normalizarClaseMerma('CORTESIA', 'CONSUMO_INTERNO', null)).toBe('CORTESIA');
    expect(normalizarClaseMerma(null, 'CONSUMO_INTERNO', 'Café')).toBe('CONSUMO_PERSONAL');
    expect(normalizarClaseMerma(null, 'MERMA', 'Rotura: se cayó')).toBe('ROTURA');
    expect(normalizarClaseMerma('MERMA', 'MERMA', 'Otro motivo')).toBe('OTRA');
  });
});
