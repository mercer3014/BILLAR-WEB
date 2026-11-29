import { describe, expect, it } from 'vitest';
import {
  calcularCobroTiempo,
  type EntradaCalculoTiempo,
  type FranjaTarifa,
  type TarifaAplicada,
} from '../src/rules/tarifa.rule.js';

const TODOS_LOS_DIAS = [1, 2, 3, 4, 5, 6, 7];

const DIA: FranjaTarifa = {
  nombre: 'Día',
  diasSemana: TODOS_LOS_DIAS,
  horaInicio: '09:00',
  horaFin: '18:00',
  precioHora: 15,
};

const NOCHE: FranjaTarifa = {
  nombre: 'Noche',
  diasSemana: TODOS_LOS_DIAS,
  horaInicio: '18:00',
  horaFin: '02:00',
  precioHora: 20,
};

function tarifa(cambios: Partial<TarifaAplicada> = {}): TarifaAplicada {
  return {
    modalidad: 'POR_HORA',
    minutosBloque: 15,
    minutosTolerancia: 5,
    minutosMinimo: 30,
    redondeo: 0,
    franjas: [NOCHE],
    cruceFranja: 'PRORRATEO',
    zonaHoraria: 'America/La_Paz',
    ...cambios,
  };
}

/** Fecha y hora de La Paz (UTC-4). El 2026-03-02 es lunes. */
function laPaz(fechaHora: string): Date {
  return new Date(`${fechaHora}-04:00`);
}

const INICIO = laPaz('2026-03-02T20:00:00');

function masMinutos(base: Date, minutos: number): Date {
  return new Date(base.getTime() + minutos * 60_000);
}

/** Calcula una sesión que empieza en `inicio` y dura `minutos` */
function jugar(minutos: number, cambios: Partial<EntradaCalculoTiempo> = {}) {
  const inicio = cambios.inicio ?? INICIO;
  return calcularCobroTiempo({
    inicio,
    fin: masMinutos(inicio, minutos),
    pausas: [],
    modalidad: 'LIBRE',
    tarifa: tarifa(),
    ...cambios,
  });
}

describe('casos obligatorios: noche Bs 20/h, bloque 15, tolerancia 5, mínimo 30', () => {
  it.each([
    ['0:20', 20, 10, 30],
    ['0:30', 30, 10, 30],
    ['1:04', 64, 20, 60],
    ['1:06', 66, 25, 75],
    ['1:11', 71, 25, 75],
    ['1:21', 81, 30, 90],
    ['2:00', 120, 40, 120],
  ])('jugado %s', (_, minutos, monto, cobrados) => {
    const r = jugar(minutos);
    expect(r.minutosJugados).toBe(minutos);
    expect(r.minutosCobrados).toBe(cobrados);
    expect(r.monto).toBe(monto);
    expect(r.excedeContratado).toBe(false);
  });

  it('con 1:11 avisa que en 9 min pasa a Bs 30', () => {
    expect(jugar(71).proximoCambio).toEqual({ minutosFaltantes: 9, montoSiguiente: 30 });
  });

  it('el aviso coincide con el momento en que cambia el cobro', () => {
    expect(jugar(80).monto).toBe(25);
    expect(jugar(80).proximoCambio).toEqual({ minutosFaltantes: 0, montoSiguiente: 30 });
    expect(jugar(81).monto).toBe(30);
  });
});

describe('minutos jugados y pausas', () => {
  it('redondea los minutos hacia abajo', () => {
    expect(jugar(65.99).minutosJugados).toBe(65);
  });

  it('descuenta una pausa de 8 min', () => {
    const r = jugar(72, { pausas: [{ inicio: masMinutos(INICIO, 10), fin: masMinutos(INICIO, 18) }] });
    expect(r.minutosJugados).toBe(64);
    expect(r.monto).toBe(20);
  });

  it('cierra en `fin` una pausa abierta', () => {
    const r = jugar(90, { pausas: [{ inicio: masMinutos(INICIO, 64), fin: null }] });
    expect(r.minutosJugados).toBe(64);
    expect(r.monto).toBe(20);
  });

  it('no descuenta dos veces las pausas superpuestas ni lo que cae fuera de la sesión', () => {
    const r = jugar(60, {
      pausas: [
        { inicio: masMinutos(INICIO, -5), fin: masMinutos(INICIO, 10) },
        { inicio: masMinutos(INICIO, 5), fin: masMinutos(INICIO, 15) },
      ],
    });
    expect(r.minutosJugados).toBe(45);
  });
});

describe('tiempo FIJO y PREPAGO', () => {
  it.each(['FIJO', 'PREPAGO'] as const)('%s de 1 h jugando 0:40 cobra la hora', (modalidad) => {
    const r = jugar(40, { modalidad, minutosContratados: 60 });
    expect(r.monto).toBe(20);
    expect(r.excedeContratado).toBe(false);
    expect(r.minutosExcedidos).toBe(0);
  });

  it('FIJO de 1 h jugando 1:11 cobra 25 y marca el excedente', () => {
    const r = jugar(71, { modalidad: 'FIJO', minutosContratados: 60 });
    expect(r.monto).toBe(25);
    expect(r.excedeContratado).toBe(true);
    expect(r.minutosExcedidos).toBe(11);
  });
});

describe('PAQUETE y SIN_TIEMPO', () => {
  const paquete = tarifa({ modalidad: 'PAQUETE', precioPaquete: 150, minutosPaquete: 180 });

  it('dentro del paquete cobra solo el precio del paquete', () => {
    const r = jugar(100, { tarifa: paquete });
    expect(r.monto).toBe(150);
    expect(r.minutosCobrados).toBe(180);
  });

  it('Bs 150 / 3 h jugando 3:20 cobra 150 más el excedente por bloques', () => {
    const r = jugar(200, { tarifa: paquete });
    expect(r.minutosCobrados).toBe(195);
    expect(r.monto).toBe(155);
    expect(r.detalle).toEqual([
      { franja: 'Paquete', minutos: 180, precioHora: 50, monto: 150 },
      { franja: 'Noche', minutos: 15, precioHora: 20, monto: 5 },
    ]);
  });

  it('el excedente no tiene mínimo', () => {
    expect(jugar(185, { tarifa: paquete }).monto).toBe(150);
  });

  it('SIN_TIEMPO cobra 0', () => {
    const r = jugar(120, { tarifa: tarifa({ modalidad: 'SIN_TIEMPO' }) });
    expect(r.monto).toBe(0);
    expect(r.minutosJugados).toBe(120);
    expect(r.proximoCambio).toBeNull();
  });
});

describe('franjas horarias', () => {
  const inicio = laPaz('2026-03-02T17:30:00');

  it('PRORRATEO valora cada minuto con su franja', () => {
    const r = jugar(60, { inicio, tarifa: tarifa({ franjas: [DIA, NOCHE] }) });
    expect(r.monto).toBe(17.5);
    expect(r.detalle).toEqual([
      { franja: 'Día', minutos: 30, precioHora: 15, monto: 7.5 },
      { franja: 'Noche', minutos: 30, precioHora: 20, monto: 10 },
    ]);
  });

  it('PRECIO_INICIO cobra todo con la franja del inicio', () => {
    const r = jugar(60, { inicio, tarifa: tarifa({ franjas: [DIA, NOCHE], cruceFranja: 'PRECIO_INICIO' }) });
    expect(r.monto).toBe(15);
  });

  it('los minutos cobrados de más usan la franja del último minuto jugado', () => {
    // 20 min jugados (10 de día y 10 de noche) y 10 de relleno hasta el mínimo, a precio de noche
    const r = jugar(20, { inicio: laPaz('2026-03-02T17:50:00'), tarifa: tarifa({ franjas: [DIA, NOCHE] }) });
    expect(r.monto).toBe(9.17);
  });

  it('el tiempo en pausa no cuenta para elegir la franja', () => {
    const r = jugar(90, {
      inicio,
      pausas: [{ inicio, fin: laPaz('2026-03-02T18:00:00') }],
      tarifa: tarifa({ franjas: [DIA, NOCHE] }),
    });
    expect(r.monto).toBe(20);
  });

  it('una franja que cruza medianoche pertenece al día en que empieza', () => {
    const franjas: FranjaTarifa[] = [
      { ...NOCHE, nombre: 'Noche de viernes', diasSemana: [5] },
      { ...DIA, nombre: 'Cara', diasSemana: [1], precioHora: 40 },
    ];
    // Viernes 6 a las 23:30 hasta sábado 7 a las 00:30
    const r = jugar(60, { inicio: laPaz('2026-03-06T23:30:00'), tarifa: tarifa({ franjas }) });
    expect(r.monto).toBe(20);
    expect(r.detalle).toHaveLength(1);
  });

  it('un minuto sin franja usa la más cara', () => {
    const r = jugar(60, { inicio: laPaz('2026-03-02T03:00:00'), tarifa: tarifa({ franjas: [DIA, NOCHE] }) });
    expect(r.monto).toBe(20);
  });

  it('sin franjas no falla', () => {
    const r = jugar(60, { tarifa: tarifa({ franjas: [] }) });
    expect(r.monto).toBe(0);
    expect(r.proximoCambio).toBeNull();
  });
});

describe('redondeo', () => {
  const franjas = [{ ...NOCHE, precioHora: 25 }];

  it('redondea hacia arriba al múltiplo de 0,50', () => {
    // 75 min a Bs 25/h = 31,25
    expect(jugar(75, { tarifa: tarifa({ franjas, redondeo: 0.5 }) }).monto).toBe(31.5);
  });

  it('no sube un monto que ya es múltiplo exacto', () => {
    expect(jugar(60, { tarifa: tarifa({ redondeo: 0.5 }) }).monto).toBe(20);
  });

  it('sin redondeo deja 2 decimales', () => {
    expect(jugar(75, { tarifa: tarifa({ franjas }) }).monto).toBe(31.25);
  });
});
