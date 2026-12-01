import { describe, expect, it } from 'vitest';
import { ROLES_INICIALES } from '../src/constants/permisos.js';
import {
  armarAlertas,
  filtrarAlertas,
  resumirVentasMismaHora,
  ventanasMismaHora,
  type HechosAlertas,
} from '../src/index.js';

const AHORA = new Date('2026-11-29T18:30:00.000Z');
const SUC = '01950000-0000-7000-8000-000000000010';

function hace(minutos: number): string {
  return new Date(AHORA.getTime() - minutos * 60_000).toISOString();
}

function vacios(): HechosAlertas {
  return {
    partidas: [],
    cuentasSinMesa: [],
    reservas: [],
    pagosPendientes: [],
    turnosAbiertos: [],
    stockBajo: [],
  };
}

describe('alertas', () => {
  it('el tiempo vencido aparece a los 11 min y se vuelve urgente a los 30', () => {
    const base = {
      sucursalId: SUC,
      sucursalNombre: 'Central',
      mesaId: 'm1',
      mesaNombre: 'Mesa 1',
      modalidad: 'FIJO' as const,
      minutosJugados: 41,
      consumo: 0,
      cantidadPausas: 0,
      enJuego: true,
      monto: 40,
      iniciaEn: hace(41),
    };
    const aviso = armarAlertas({ ...vacios(), partidas: [{ ...base, minutosExcedidos: 11 }] }, AHORA);
    expect(aviso.map((a) => a.tipo)).toEqual(['tiempo_vencido']);
    expect(aviso[0]?.gravedad).toBe('aviso');

    const urgente = armarAlertas({ ...vacios(), partidas: [{ ...base, minutosExcedidos: 30 }] }, AHORA);
    expect(urgente[0]?.gravedad).toBe('urgente');

    const resuelto = armarAlertas({ ...vacios(), partidas: [{ ...base, minutosExcedidos: 10 }] }, AHORA);
    expect(resuelto).toEqual([]);
  });

  it('la mesa quieta aparece a las 3 h y desaparece si hay consumo o una pausa', () => {
    const partida = {
      sucursalId: SUC,
      sucursalNombre: 'Central',
      mesaId: 'm2',
      mesaNombre: 'Mesa 2',
      modalidad: 'LIBRE' as const,
      minutosExcedidos: 0,
      minutosJugados: 181,
      consumo: 0,
      cantidadPausas: 0,
      enJuego: true,
      monto: 180,
      iniciaEn: hace(181),
    };
    expect(armarAlertas({ ...vacios(), partidas: [partida] }, AHORA)[0]?.tipo).toBe('mesa_sin_movimiento');
    expect(armarAlertas({ ...vacios(), partidas: [{ ...partida, consumo: 12 }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), partidas: [{ ...partida, cantidadPausas: 1 }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), partidas: [{ ...partida, enJuego: false }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), partidas: [{ ...partida, minutosJugados: 180 }] }, AHORA)).toEqual([]);
  });

  it('la cuenta sin mesa aparece después de 60 min y desaparece al cobrarse', () => {
    const cuenta = {
      sucursalId: SUC,
      sucursalNombre: 'Central',
      cuentaId: 'c1',
      numero: 12,
      abiertaEn: hace(61),
      saldo: 35,
      esDivision: false,
    };
    const alertas = armarAlertas({ ...vacios(), cuentasSinMesa: [cuenta] }, AHORA);
    expect(alertas[0]).toMatchObject({ tipo: 'cuenta_sin_mesa', monto: 35, enlace: '/ventas' });
    expect(armarAlertas({ ...vacios(), cuentasSinMesa: [{ ...cuenta, abiertaEn: hace(60) }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), cuentasSinMesa: [] }, AHORA)).toEqual([]);
  });

  it('la reserva sin abrir pasa la tolerancia y desaparece si se cumple o se marca', () => {
    const reserva = {
      sucursalId: SUC,
      sucursalNombre: 'Central',
      reservaId: 'r1',
      mesaNombre: 'Mesa 4',
      contacto: 'Ana',
      iniciaEn: hace(20),
      estado: 'PENDIENTE' as const,
    };
    expect(armarAlertas({ ...vacios(), reservas: [reserva] }, AHORA)[0]?.tipo).toBe('reserva_no_llego');
    expect(armarAlertas({ ...vacios(), reservas: [{ ...reserva, iniciaEn: hace(10) }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), reservas: [{ ...reserva, estado: 'CUMPLIDA' }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), reservas: [{ ...reserva, estado: 'NO_ASISTIO' }] }, AHORA)).toEqual([]);
  });

  it('el pago por verificar es urgente a los 30 min y desaparece al confirmarse', () => {
    const pago = {
      sucursalId: SUC,
      sucursalNombre: 'Central',
      pagoId: 'p1',
      monto: 40,
      metodo: 'QR',
      fecha: hace(31),
      cuentaNumero: 8,
    };
    const alertas = armarAlertas({ ...vacios(), pagosPendientes: [pago] }, AHORA);
    expect(alertas[0]).toMatchObject({ tipo: 'pago_por_verificar', gravedad: 'urgente', monto: 40 });
    expect(armarAlertas({ ...vacios(), pagosPendientes: [{ ...pago, fecha: hace(30) }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), pagosPendientes: [] }, AHORA)).toEqual([]);
  });

  it('la caja abierta de más aparece a las 14 h y desaparece si el turno es reciente', () => {
    const turno = {
      sucursalId: SUC,
      sucursalNombre: 'Central',
      turnoId: 't1',
      caja: 'Mostrador',
      cajero: 'Mariela',
      abiertoEn: hace(14 * 60 + 1),
    };
    expect(armarAlertas({ ...vacios(), turnosAbiertos: [turno] }, AHORA)[0]?.tipo).toBe('caja_abierta');
    expect(armarAlertas({ ...vacios(), turnosAbiertos: [{ ...turno, abiertoEn: hace(14 * 60) }] }, AHORA)).toEqual([]);
    expect(armarAlertas({ ...vacios(), turnosAbiertos: [] }, AHORA)).toEqual([]);
  });

  it('el stock bajo se agrupa en una alerta y desaparece cuando no queda ninguno', () => {
    const bajo = { sucursalId: SUC, sucursalNombre: 'Central', cantidad: 4 };
    const alertas = armarAlertas({ ...vacios(), stockBajo: [bajo] }, AHORA);
    expect(alertas[0]).toMatchObject({ tipo: 'stock_bajo', detalle: '4 productos en el mínimo o por debajo' });
    expect(armarAlertas({ ...vacios(), stockBajo: [{ ...bajo, cantidad: 0 }] }, AHORA)).toEqual([]);
  });

  it('un cajero ve lo operativo y la caja, no el stock', () => {
    const todas = armarAlertas(
      {
        partidas: [],
        cuentasSinMesa: [],
        reservas: [],
        pagosPendientes: [
          { sucursalId: SUC, sucursalNombre: 'Central', pagoId: 'p', monto: 10, metodo: 'QR', fecha: hace(40), cuentaNumero: 1 },
        ],
        turnosAbiertos: [
          { sucursalId: SUC, sucursalNombre: 'Central', turnoId: 't', caja: 'Mostrador', cajero: 'Ana', abiertoEn: hace(15 * 60) },
        ],
        stockBajo: [{ sucursalId: SUC, sucursalNombre: 'Central', cantidad: 2 }],
      },
      AHORA,
    );
    const cajero = filtrarAlertas(todas, { ...ROLES_INICIALES.Cajero }, false);
    expect(cajero.map((a) => a.tipo).sort()).toEqual(['caja_abierta', 'pago_por_verificar']);
    const inventario = filtrarAlertas(todas, { 'inventario.ajustar': 'true' }, false);
    expect(inventario.map((a) => a.tipo)).toEqual(['stock_bajo']);
  });
});

describe('hoy contra ayer a la misma hora en La Paz', () => {
  it('corta ambos días a las 14:30 y no cuenta lo posterior ni lo pendiente', () => {
    const ventanas = ventanasMismaHora(AHORA, 'America/La_Paz');
    expect(ventanas.inicioHoy.toISOString()).toBe('2026-11-29T04:00:00.000Z');
    expect(ventanas.finHoy.toISOString()).toBe('2026-11-29T18:30:00.000Z');
    expect(ventanas.inicioAyer.toISOString()).toBe('2026-11-28T04:00:00.000Z');
    expect(ventanas.finAyer.toISOString()).toBe('2026-11-28T18:30:00.000Z');

    const resumen = resumirVentasMismaHora(
      [
        { cuentaId: 'a', sucursalId: SUC, fecha: '2026-11-29T16:00:00.000Z', monto: 80, estado: 'CONFIRMADO' },
        { cuentaId: 'a', sucursalId: SUC, fecha: '2026-11-29T17:00:00.000Z', monto: 20, estado: 'CONFIRMADO' },
        { cuentaId: 'b', sucursalId: SUC, fecha: '2026-11-29T18:00:00.000Z', monto: 40, estado: 'CONFIRMADO' },
        { cuentaId: 'c', sucursalId: SUC, fecha: '2026-11-29T20:00:00.000Z', monto: 999, estado: 'CONFIRMADO' },
        { cuentaId: 'd', sucursalId: SUC, fecha: '2026-11-28T16:00:00.000Z', monto: 60, estado: 'CONFIRMADO' },
        { cuentaId: 'e', sucursalId: SUC, fecha: '2026-11-28T20:00:00.000Z', monto: 500, estado: 'CONFIRMADO' },
        { cuentaId: 'f', sucursalId: SUC, fecha: '2026-11-29T17:30:00.000Z', monto: 30, estado: 'PENDIENTE' },
      ],
      [
        { cuentaId: 'a', sucursalId: SUC, tipo: 'TIEMPO', subtotal: 50 },
        { cuentaId: 'a', sucursalId: SUC, tipo: 'PRODUCTO', subtotal: 50 },
        { cuentaId: 'b', sucursalId: SUC, tipo: 'TIEMPO', subtotal: 10 },
        { cuentaId: 'b', sucursalId: SUC, tipo: 'PRODUCTO', subtotal: 30 },
        { cuentaId: 'c', sucursalId: SUC, tipo: 'PRODUCTO', subtotal: 999 },
        { cuentaId: 'd', sucursalId: SUC, tipo: 'TIEMPO', subtotal: 60 },
      ],
      AHORA,
      'America/La_Paz',
    );

    expect(resumen.ventasHoy).toBe(140);
    expect(resumen.ventasAyerMismaHora).toBe(60);
    expect(resumen.variacionPct).toBe(133.3);
    expect(resumen.direccion).toBe('sube');
    expect(resumen.ticketPromedio).toBe(70);
    expect(resumen.tiempo).toBe(60);
    expect(resumen.consumo).toBe(80);
  });

  it('un abono parcial reparte tiempo y consumo según lo cobrado, no por la cuenta entera', () => {
    const resumen = resumirVentasMismaHora(
      [{ cuentaId: 'a', sucursalId: SUC, fecha: '2026-11-29T16:00:00.000Z', monto: 10, estado: 'CONFIRMADO' }],
      [
        { cuentaId: 'a', sucursalId: SUC, tipo: 'TIEMPO', subtotal: 20 },
        { cuentaId: 'a', sucursalId: SUC, tipo: 'PRODUCTO', subtotal: 30 },
      ],
      AHORA,
      'America/La_Paz',
    );
    expect(resumen.ventasHoy).toBe(10);
    expect(resumen.tiempo).toBe(4);
    expect(resumen.consumo).toBe(6);
  });

  it('sin ventas ayer no inventa un porcentaje', () => {
    const resumen = resumirVentasMismaHora(
      [{ cuentaId: 'a', sucursalId: SUC, fecha: '2026-11-29T16:00:00.000Z', monto: 40, estado: 'CONFIRMADO' }],
      [],
      AHORA,
      'America/La_Paz',
    );
    expect(resumen.variacionPct).toBeNull();
    expect(resumen.direccion).toBe('sube');
  });
});
