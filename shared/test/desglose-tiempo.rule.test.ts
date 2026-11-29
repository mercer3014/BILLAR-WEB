import { describe, expect, it } from 'vitest';
import { desgloseTiempoMesa } from '../src/rules/desglose-tiempo.rule.js';
import { calcularCobroTiempo, type EntradaCalculoTiempo, type TarifaAplicada } from '../src/rules/tarifa.rule.js';

const tarifaBase: TarifaAplicada = {
  modalidad: 'POR_HORA',
  minutosBloque: 15,
  minutosTolerancia: 5,
  minutosMinimo: 0,
  redondeo: 0,
  franjas: [{ nombre: 'General', diasSemana: [1, 2, 3, 4, 5, 6, 7], horaInicio: '00:00', horaFin: '23:59', precioHora: 60 }],
  cruceFranja: 'PRORRATEO',
  zonaHoraria: 'America/La_Paz',
};

describe('desgloseTiempoMesa', () => {
  it('separa contratado y extra en FIJO', () => {
    const inicio = new Date('2026-11-29T20:00:00-04:00');
    const fin = new Date('2026-11-29T21:12:00-04:00');
    const entrada: EntradaCalculoTiempo = {
      inicio,
      fin,
      pausas: [],
      modalidad: 'FIJO',
      minutosContratados: 60,
      tarifa: tarifaBase,
    };
    const total = calcularCobroTiempo(entrada);
    const d = desgloseTiempoMesa(entrada, total);
    expect(d.lineas.some((l) => l.tipo === 'contratado')).toBe(true);
    expect(d.lineas.some((l) => l.tipo === 'extra')).toBe(true);
    const suma = d.lineas.reduce((s, l) => s + ('monto' in l ? l.monto : 0), 0);
    expect(Math.round(suma * 100)).toBe(Math.round(total.monto * 100));
    expect(d.totalMonto).toBe(total.monto);
  });
});