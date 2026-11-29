import { describe, expect, it } from 'vitest';
import { horaDePared } from '../../src/services/exportar-libro.service.js';

describe('fechas en Excel', () => {
  it('escribe la hora de La Paz, no la de UTC', () => {
    // 29/11/2026 21:30 en La Paz = 30/11/2026 01:30 UTC
    const r = horaDePared(new Date('2026-11-30T01:30:00Z'), 'America/La_Paz');
    expect(r.toISOString()).toBe('2026-11-29T21:30:00.000Z');
  });
});
