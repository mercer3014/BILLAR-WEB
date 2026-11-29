import { describe, expect, it } from 'vitest';
import { repartirPagos } from '../src/rules/cobro.rule.js';
import { normalizarTarifaAplicada } from '../src/rules/tarifa.rule.js';
import { abrirMesaSchema, anularItemSchema, cobrarCuentaSchema } from '../src/schemas/cuentas.schema.js';

const ID = '01950000-0000-7000-8000-000000000001';
const efectivo = (montoRecibido: number) => ({ esEfectivo: true, montoRecibido });
const qr = (monto: number) => ({ esEfectivo: false, monto });

describe('repartirPagos', () => {
  it('el efectivo cubre el total y devuelve el cambio, sin errores de decimales', () => {
    expect(repartirPagos(43.7, [efectivo(50)])).toEqual({
      ok: true,
      cambio: 6.3,
      pagos: [{ monto: 43.7, montoRecibido: 50, cambio: 6.3 }],
    });
    expect(repartirPagos(0.3, [qr(0.1), qr(0.2)])).toMatchObject({ ok: true, cambio: 0 });
  });

  it('en un pago mixto el efectivo cubre solo lo que falta, en cualquier orden', () => {
    expect(repartirPagos(38, [efectivo(10), qr(30)])).toMatchObject({
      ok: true,
      cambio: 2,
      pagos: [
        { monto: 8, montoRecibido: 10, cambio: 2 },
        { monto: 30, montoRecibido: null, cambio: 0 },
      ],
    });
  });

  it.each([
    ['INSUFICIENTE', 38, [efectivo(37.99)]],
    ['INSUFICIENTE', 38, [qr(30)]],
    ['INSUFICIENTE', 38, []],
    ['EXCEDIDO', 38, [qr(38.5)]],
    ['FALTA_MONTO', 38, [{ esEfectivo: false }]],
    ['FALTA_MONTO', 38, [{ esEfectivo: true }]],
    ['PAGO_SOBRANTE', 38, [efectivo(20), efectivo(20)]],
    ['PAGO_SOBRANTE', 38, [qr(38), efectivo(5)]],
    ['PAGO_SOBRANTE', 0, [efectivo(5)]],
  ])('%s con total %s', (error, total, pagos) => {
    expect(repartirPagos(total, pagos)).toEqual({ ok: false, error });
  });

  it('una cuenta en cero se cierra sin pagos', () => {
    expect(repartirPagos(0, [])).toEqual({ ok: true, pagos: [], cambio: 0 });
  });
});

describe('esquemas del flujo de mesa', () => {
  it('abrir por minutos exige los minutos', () => {
    expect(abrirMesaSchema.safeParse({ modalidad: 'FIJO' }).success).toBe(false);
    expect(abrirMesaSchema.safeParse({ modalidad: 'FIJO', minutosContratados: 60 }).success).toBe(true);
    expect(abrirMesaSchema.safeParse({ modalidad: 'LIBRE', jugadores: 0 }).success).toBe(false);
  });

  it('anular exige un motivo de verdad', () => {
    expect(anularItemSchema.safeParse({ motivo: '   ' }).success).toBe(false);
    expect(anularItemSchema.safeParse({ motivo: 'Se marcó mal' }).success).toBe(true);
  });

  it('cobrar rechaza montos negativos, con tres decimales o campos extra', () => {
    const base = { pagos: [{ metodoPagoId: ID, montoRecibido: 50 }] };
    expect(cobrarCuentaSchema.safeParse(base).success).toBe(true);
    for (const montoRecibido of [-1, 0, 10.005]) {
      expect(cobrarCuentaSchema.safeParse({ pagos: [{ metodoPagoId: ID, montoRecibido }] }).success).toBe(false);
    }
    expect(cobrarCuentaSchema.safeParse({ ...base, total: 1 }).success).toBe(false);
  });
});

describe('normalizarTarifaAplicada', () => {
  it('completa lo que falte en la foto guardada', () => {
    expect(normalizarTarifaAplicada(null, 'America/La_Paz')).toMatchObject({
      modalidad: 'POR_HORA',
      minutosBloque: 15,
      cruceFranja: 'PRORRATEO',
      zonaHoraria: 'America/La_Paz',
      franjas: [],
    });
  });
});
