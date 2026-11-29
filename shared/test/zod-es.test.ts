import { describe, expect, it } from 'vitest';
import { ingresarSchema } from '../src/index.js';

describe('mensajes de validación', () => {
  it('salen en español', () => {
    const r = ingresarSchema.safeParse({});
    expect(r.success).toBe(false);
    const textos = r.success ? [] : r.error.issues.map((i) => i.message).join(' ');
    expect(textos).not.toMatch(/Invalid input|expected/i);
    expect(textos).toMatch(/inválid|esperado|Entrada/i);
  });
});
