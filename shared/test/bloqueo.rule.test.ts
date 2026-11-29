import { describe, expect, it } from 'vitest';
import {
  BLOQUEO,
  registrarIngresoCorrecto,
  registrarIntentoFallido,
  verificarBloqueo,
  type EstadoBloqueo,
} from '../src/rules/bloqueo.rule.js';

const limpio: EstadoBloqueo = { intentosFallidos: 0, nivelBloqueo: 0, bloqueadoHasta: null, bloqueoPermanente: false };
const t0 = new Date('2026-11-28T20:00:00Z');

function fallar(estado: EstadoBloqueo, veces: number, ahora = t0): EstadoBloqueo {
  let e = estado;
  for (let i = 0; i < veces; i++) e = registrarIntentoFallido(e, ahora);
  return e;
}

describe('bloqueo progresivo', () => {
  it('4 fallos no bloquean; el 5.º bloquea 5 min (nivel 1)', () => {
    expect(verificarBloqueo(fallar(limpio, 4), t0).bloqueado).toBe(false);
    const e = fallar(limpio, 5);
    expect(e.nivelBloqueo).toBe(1);
    expect(verificarBloqueo(e, t0).segundosRestantes).toBe(300);
    expect(verificarBloqueo(e, new Date(t0.getTime() + 301_000)).bloqueado).toBe(false);
  });

  it('niveles 2 y 3 duran 15 y 60 min', () => {
    const n2 = fallar(fallar(limpio, 5), 5);
    expect(n2.nivelBloqueo).toBe(2);
    expect(verificarBloqueo(n2, t0).segundosRestantes).toBe(900);
    const n3 = fallar(n2, 5);
    expect(n3.nivelBloqueo).toBe(3);
    expect(verificarBloqueo(n3, t0).segundosRestantes).toBe(3600);
  });

  it('la contraseña nunca llega a bloqueo permanente: se queda en 60 min', () => {
    const muchos = fallar(limpio, 500);
    expect(muchos.nivelBloqueo).toBe(BLOQUEO.NIVEL_MAXIMO_TEMPORAL);
    expect(muchos.bloqueoPermanente).toBe(false);
    expect(verificarBloqueo(muchos, t0)).toEqual({ bloqueado: true, permanente: false, segundosRestantes: 3600 });
    expect(verificarBloqueo(muchos, new Date(t0.getTime() + 3_601_000)).bloqueado).toBe(false);
    // Indicar el método explícitamente da el mismo resultado
    expect(registrarIntentoFallido({ ...muchos, intentosFallidos: 4 }, t0, 'CONTRASENA')).toEqual(muchos);
  });

  it('el PIN sí queda permanente en el 4.º nivel', () => {
    let pin = limpio;
    for (let i = 0; i < 20; i++) pin = registrarIntentoFallido(pin, t0, 'PIN');
    expect(pin.nivelBloqueo).toBe(BLOQUEO.NIVEL_PERMANENTE);
    expect(pin.bloqueoPermanente).toBe(true);
    expect(verificarBloqueo(pin, new Date(t0.getTime() + 86_400_000 * 365)).permanente).toBe(true);
  });

  it('un ingreso correcto reinicia intentos y nivel, pero no el permanente', () => {
    const n2 = fallar(fallar(limpio, 5), 5);
    expect(registrarIngresoCorrecto(n2)).toEqual(limpio);
    const permanente = { ...limpio, bloqueoPermanente: true, nivelBloqueo: 4 };
    expect(registrarIngresoCorrecto(permanente).bloqueoPermanente).toBe(true);
  });
});
