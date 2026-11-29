import { describe, expect, it } from 'vitest';
import {
  estadoDiferencia,
  fechaOperativa,
  limiteMovimientoCaja,
  subtotalDenominacion,
  totalConteo,
} from '../src/rules/caja.rule.js';
import { cerrarTurnoSchema, conteoSchema, crearMovimientoCajaSchema } from '../src/schemas/caja.schema.js';

const ID = '01950000-0000-7000-8000-000000000001';
const OTRO = '01950000-0000-7000-8000-000000000002';

describe('Conteo por denominación', () => {
  it('suma monedas de 10 y 20 centavos sin errores de decimales', () => {
    expect(subtotalDenominacion(0.1, 3)).toBe(0.3);
    expect(totalConteo([{ valor: 0.1, cantidad: 1 }, { valor: 0.2, cantidad: 1 }])).toBe(0.3);
    expect(totalConteo([{ valor: 200, cantidad: 2 }, { valor: 0.5, cantidad: 3 }])).toBe(401.5);
    expect(totalConteo([])).toBe(0);
  });

  it('rechaza cantidades negativas, fraccionarias o denominaciones repetidas', () => {
    expect(conteoSchema.safeParse([{ denominacionId: ID, cantidad: -1 }]).success).toBe(false);
    expect(conteoSchema.safeParse([{ denominacionId: ID, cantidad: 1.5 }]).success).toBe(false);
    expect(
      conteoSchema.safeParse([{ denominacionId: ID, cantidad: 1 }, { denominacionId: ID, cantidad: 2 }]).success,
    ).toBe(false);
    expect(
      conteoSchema.safeParse([{ denominacionId: ID, cantidad: 0 }, { denominacionId: OTRO, cantidad: 2 }]).success,
    ).toBe(true);
  });
});

describe('Resultado del arqueo', () => {
  it('distingue cuadra, sobrante y faltante', () => {
    expect(estadoDiferencia(0)).toBe('CUADRA');
    expect(estadoDiferencia(0.001)).toBe('CUADRA');
    expect(estadoDiferencia(0.1)).toBe('SOBRANTE');
    expect(estadoDiferencia(-5)).toBe('FALTANTE');
  });
});

describe('Límite de movimientos', () => {
  it('un número limita; "true" y "SIN_LIMITE" no', () => {
    expect(limiteMovimientoCaja('100')).toBe(100);
    expect(limiteMovimientoCaja('0')).toBe(0);
    expect(limiteMovimientoCaja('SIN_LIMITE')).toBeNull();
    expect(limiteMovimientoCaja('true')).toBeNull();
    expect(limiteMovimientoCaja(undefined)).toBeNull();
  });
});

describe('Fecha operativa (corte 06:00 en La Paz, UTC−4)', () => {
  const dia = (iso: string) => fechaOperativa(new Date(iso), 'America/La_Paz', 360);

  it('antes del corte todavía es el día anterior', () => {
    expect(dia('2026-11-29T03:59:00Z')).toBe('2026-11-28'); // 28 a las 23:59
    expect(dia('2026-11-29T05:00:00Z')).toBe('2026-11-28'); // 29 a las 01:00
    expect(dia('2026-11-29T09:59:00Z')).toBe('2026-11-28'); // 29 a las 05:59
    expect(dia('2026-11-29T10:00:00Z')).toBe('2026-11-29'); // 29 a las 06:00
  });

  it('cruza fin de mes y de año', () => {
    expect(dia('2026-12-01T06:00:00Z')).toBe('2026-11-30');
    expect(dia('2027-01-01T07:00:00Z')).toBe('2026-12-31');
  });
});

describe('Esquemas de caja', () => {
  const base = { monto: 20, concepto: 'Compra de hielo' };

  it('ingreso y egreso exigen motivo; la sangría no', () => {
    expect(crearMovimientoCajaSchema.safeParse({ ...base, clase: 'EGRESO' }).success).toBe(false);
    expect(crearMovimientoCajaSchema.safeParse({ ...base, clase: 'INGRESO' }).success).toBe(false);
    expect(crearMovimientoCajaSchema.safeParse({ ...base, clase: 'EGRESO', motivoId: ID }).success).toBe(true);
    expect(crearMovimientoCajaSchema.safeParse({ ...base, clase: 'SANGRIA' }).success).toBe(true);
  });

  it('rechaza montos en cero, con 3 decimales o sin concepto', () => {
    for (const cambio of [{ monto: 0 }, { monto: -5 }, { monto: 1.005 }, { concepto: '  ' }]) {
      expect(crearMovimientoCajaSchema.safeParse({ ...base, clase: 'SANGRIA', ...cambio }).success).toBe(false);
    }
  });

  it('el cliente no puede enviar el esperado ni la diferencia', () => {
    expect(cerrarTurnoSchema.safeParse({ fondoSiguiente: 0, diferencia: 0 }).success).toBe(false);
    expect(cerrarTurnoSchema.safeParse({ fondoSiguiente: 0 }).success).toBe(true);
  });
});
