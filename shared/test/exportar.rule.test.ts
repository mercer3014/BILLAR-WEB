import { describe, expect, it } from 'vitest';
import {
  esTextoPotencialFormula,
  margenProducto,
  MAX_FILAS_BITACORA_EXPORTAR,
  nombreArchivoXlsx,
  neutralizarTextoExcel,
  slugArchivo,
} from '../src/rules/exportar.rule.js';

describe('exportar.rule', () => {
  it('neutraliza textos que parecen fórmulas', () => {
    expect(neutralizarTextoExcel('=SUMA(A1:A2)')).toBe("'=SUMA(A1:A2)");
    expect(esTextoPotencialFormula('=malicioso')).toBe(true);
    expect(neutralizarTextoExcel('-12,50')).toBe('-12,50');
    expect(neutralizarTextoExcel('@usuario')).toBe("'@usuario");
  });

  it('arma el nombre de archivo sin acentos', () => {
    expect(nombreArchivoXlsx('productos', 'Centro Norte', '2026-11-29')).toBe('productos-centro-norte-2026-11-29.xlsx');
    expect(slugArchivo('Equipetrol · Sur')).toBe('equipetrol-sur');
  });

  it('calcula margen en Bs y porcentaje', () => {
    expect(margenProducto(10, 4)).toEqual({ bs: 6, pct: 60 });
    expect(margenProducto(0, 0).pct).toBeNull();
  });

  it('expone el tope de bitácora', () => {
    expect(MAX_FILAS_BITACORA_EXPORTAR).toBe(50_000);
  });
});