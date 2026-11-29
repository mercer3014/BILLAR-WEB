import { describe, expect, it } from 'vitest';
import { PERMISOS, ROLES_INICIALES } from '../src/constants/permisos.js';
import { repartirPagosParciales } from '../src/rules/cobro.rule.js';
import { limiteDescuento, montoDescuento, topeDescuento } from '../src/rules/descuento.rule.js';
import { MONTO_MAXIMO, montoSchema } from '../src/schemas/comunes.schema.js';
import { descuentoSchema, pagoCuentaSchema } from '../src/schemas/cuentas.schema.js';

describe('montoSchema', () => {
  it.each([0, 0.1, 19.99, 1234.5, MONTO_MAXIMO])('acepta %s', (v) => {
    expect(montoSchema.safeParse(v).success).toBe(true);
  });

  it.each([1.005, 0.001, 10.0000001, 0.1 + 0.2, MONTO_MAXIMO + 0.01, 1e12, -1, Infinity, Number.NaN])(
    'rechaza %s',
    (v) => {
      expect(montoSchema.safeParse(v).success).toBe(false);
    },
  );

  it('es el que usan los pagos', () => {
    const pago = { metodoPagoId: '01950000-0000-7000-8000-000000000900' };
    expect(pagoCuentaSchema.safeParse({ ...pago, monto: 10.555 }).success).toBe(false);
    expect(pagoCuentaSchema.safeParse({ ...pago, monto: 10.55 }).success).toBe(true);
  });
});

describe('descuentos', () => {
  it('el límite sale del permiso; lo que no se entiende no autoriza nada', () => {
    expect([limiteDescuento('5'), limiteDescuento('20'), limiteDescuento('500')]).toEqual([5, 20, 100]);
    expect([limiteDescuento('true'), limiteDescuento('SIN_LIMITE')]).toEqual([null, null]);
    expect([limiteDescuento(undefined), limiteDescuento(''), limiteDescuento('false'), limiteDescuento('-3')]).toEqual([
      0, 0, 0, 0,
    ]);
  });

  it('calcula al centavo', () => {
    expect(montoDescuento(17.99, 'PORCENTAJE', 5)).toBe(0.9);
    expect(montoDescuento(38, 'PORCENTAJE', 10)).toBe(3.8);
    expect(montoDescuento(38, 'MONTO', 2.5)).toBe(2.5);
    // Usar justo el límite no puede pasarse por el redondeo
    expect(montoDescuento(17.99, 'PORCENTAJE', 5)).toBe(topeDescuento(17.99, 5));
    expect(topeDescuento(17.99, null)).toBe(17.99);
  });

  it('el porcentaje no pasa de 100 y el motivo es obligatorio', () => {
    const base = { tipo: 'PORCENTAJE', valor: 10, motivo: 'Cliente frecuente' };
    expect(descuentoSchema.safeParse(base).success).toBe(true);
    expect(descuentoSchema.safeParse({ ...base, valor: 101 }).success).toBe(false);
    expect(descuentoSchema.safeParse({ ...base, valor: 0 }).success).toBe(false);
    expect(descuentoSchema.safeParse({ ...base, motivo: ' ' }).success).toBe(false);
    expect(descuentoSchema.safeParse({ ...base, tipo: 'MONTO', valor: 150 }).success).toBe(true);
  });
});

describe('repartirPagosParciales (fiado)', () => {
  const efectivo = (montoRecibido: number) => ({ esEfectivo: true, montoRecibido });
  const qr = (monto: number) => ({ esEfectivo: false, monto });

  it('sin pagos se fía todo; con pagos, el resto y sin cambio', () => {
    expect(repartirPagosParciales(38, [])).toEqual({ ok: true, pagos: [], credito: 38 });
    expect(repartirPagosParciales(38, [qr(10), efectivo(8)])).toEqual({
      ok: true,
      credito: 20,
      pagos: [
        { monto: 10, montoRecibido: null, cambio: 0 },
        { monto: 8, montoRecibido: 8, cambio: 0 },
      ],
    });
  });

  it('rechaza lo que no deja deuda o no cuadra', () => {
    expect(repartirPagosParciales(38, [efectivo(38)])).toEqual({ ok: false, error: 'SIN_SALDO' });
    expect(repartirPagosParciales(38, [efectivo(50)])).toEqual({ ok: false, error: 'EXCEDIDO' });
    expect(repartirPagosParciales(0, [])).toEqual({ ok: false, error: 'SIN_SALDO' });
    expect(repartirPagosParciales(38, [{ esEfectivo: false }])).toEqual({ ok: false, error: 'FALTA_MONTO' });
    expect(repartirPagosParciales(38, [efectivo(1), efectivo(1)])).toEqual({ ok: false, error: 'PAGO_SOBRANTE' });
  });
});

describe('permisos', () => {
  it('anular una cuenta es de dueño y encargado, no de cajero', () => {
    expect(PERMISOS.map((p) => p.codigo)).toContain('cuentas.anular');
    expect(ROLES_INICIALES.Dueño['cuentas.anular']).toBe('true');
    expect(ROLES_INICIALES.Encargado['cuentas.anular']).toBe('true');
    expect(ROLES_INICIALES.Cajero['cuentas.anular']).toBeUndefined();
  });
});
