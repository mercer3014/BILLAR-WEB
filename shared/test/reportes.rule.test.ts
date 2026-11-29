import { describe, expect, it } from 'vitest';
import {
  acumularSesionHeatmap,
  generarCsv,
  matrizHeatmapVacia,
  rangoDesdePreset,
  totalVentasBruto,
  totalVentasConfirmado,
  totalVentasPendiente,
} from '@taco/shared';
import type { VentaMetodo } from '@taco/shared';

const ventasEjemplo: VentaMetodo[] = [
  {
    codigo: 'EFECTIVO',
    nombre: 'Efectivo',
    esEfectivo: true,
    confirmado: { cantidad: 2, total: 150.5 },
    pendiente: { cantidad: 0, total: 0 },
  },
  {
    codigo: 'QR',
    nombre: 'QR',
    esEfectivo: false,
    confirmado: { cantidad: 1, total: 40 },
    pendiente: { cantidad: 1, total: 30 },
  },
];

describe('reportes.rule', () => {
  it('los totales coinciden con la suma por método de pago', () => {
    expect(totalVentasConfirmado(ventasEjemplo)).toBe(190.5);
    expect(totalVentasPendiente(ventasEjemplo)).toBe(30);
    expect(totalVentasBruto(ventasEjemplo)).toBe(220.5);
  });

  it('el CSV lleva BOM UTF-8 y respeta acentos y punto y coma', () => {
    const csv = generarCsv([
      ['Método', 'Monto'],
      ['Café', '12,50'],
    ]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Método;Monto');
    expect(csv).toContain('Café;12,50');
  });

  it('los presets de rango respetan el día contable', () => {
    expect(rangoDesdePreset('hoy', '2026-11-28')).toEqual({ desde: '2026-11-28', hasta: '2026-11-28' });
    expect(rangoDesdePreset('ayer', '2026-11-28')).toEqual({ desde: '2026-11-27', hasta: '2026-11-27' });
    expect(rangoDesdePreset('7dias', '2026-11-28')).toEqual({ desde: '2026-11-22', hasta: '2026-11-28' });
    expect(rangoDesdePreset('mes', '2026-11-28')).toEqual({ desde: '2026-11-01', hasta: '2026-11-28' });
  });

  it('acumula minutos de sesión en el mapa de calor', () => {
    const m = matrizHeatmapVacia();
    // 14:30–15:15 hora La Paz (UTC-4): inicia_en en UTC
    acumularSesionHeatmap(m, new Date('2026-11-28T18:30:00.000Z'), new Date('2026-11-28T19:15:00.000Z'), 'America/La_Paz');
    const total = m.flat().reduce((s, n) => s + n, 0);
    expect(total).toBeCloseTo(45, 1);
  });
});
describe('escaparCelda (fórmulas en CSV)', () => {
  it('neutraliza textos que empiezan como fórmula', async () => {
    const { escaparCelda } = await import('../src/rules/reportes.rule.js');
    expect(escaparCelda('=CMD|"/c calc"!A0')).toBe(`"'=CMD|""/c calc""!A0"`);
    expect(escaparCelda('+SUMA(A1)')).toBe("'+SUMA(A1)");
    expect(escaparCelda('@hoja')).toBe("'@hoja");
    expect(escaparCelda('-x')).toBe("'-x");
  });
  it('deja los números y los textos normales como están', async () => {
    const { escaparCelda } = await import('../src/rules/reportes.rule.js');
    expect(escaparCelda('-12,50')).toBe('-12,50');
    expect(escaparCelda('45')).toBe('45');
    expect(escaparCelda('Paceña 620 ml')).toBe('Paceña 620 ml');
    expect(escaparCelda('Club; Los Tigres')).toBe('"Club; Los Tigres"');
  });
});
