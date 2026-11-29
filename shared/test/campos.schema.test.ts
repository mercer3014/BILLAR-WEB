import { describe, expect, it } from 'vitest';
import {
  codigoSchema,
  filtrarCampo,
  nombreCosaSchema,
  nombrePersonaSchema,
  telefonoSchema,
  textoLibreSchema,
} from '../src/schemas/campos.schema.js';

describe('filtrarCampo (lo que se puede escribir)', () => {
  it('entero y PIN: solo dígitos', () => {
    expect(filtrarCampo('entero', '12a3-4e5')).toBe('12345');
    expect(filtrarCampo('pin', '1 2x3456789')).toBe('123456');
  });
  it('teléfono: solo dígitos, máximo 8', () => {
    expect(filtrarCampo('telefono', '+591 7712-3456')).toBe('77123456');
    expect(filtrarCampo('telefono', '7712-3456')).toBe('77123456');
  });
  it('monto: una sola marca decimal y 2 decimales', () => {
    expect(filtrarCampo('monto', '1.234,567')).toBe('1.23');
    expect(filtrarCampo('monto', '165,5')).toBe('165.5');
    expect(filtrarCampo('monto', 'Bs 20')).toBe('20');
  });
  it('nombre de persona: letras con tildes, sin números ni símbolos', () => {
    expect(filtrarCampo('nombrePersona', 'María José 3<script>')).toBe('María José script');
  });
  it('nombre de cosa: admite dígitos y símbolos comerciales', () => {
    expect(filtrarCampo('nombreCosa', 'Pool 1 & Bar')).toBe('Pool 1 & Bar');
    expect(filtrarCampo('nombreCosa', 'Tarifa 2x1: VIP')).toBe('Tarifa 2x1: VIP');
    expect(filtrarCampo('nombreCosa', "Mesa #2 (Piso 2)")).toBe('Mesa #2 (Piso 2)');
  });
  it('documento alfanumérico: letras, números y guion', () => {
    expect(filtrarCampo('documentoAlfanumerico', 'AB123456')).toBe('AB123456');
    expect(filtrarCampo('documentoAlfanumerico', 'ab-12')).toBe('ab-12');
  });
  it('código de barras: solo dígitos', () => {
    expect(filtrarCampo('codigoBarras', '7798A0123')).toBe('77980123');
  });
  it('texto libre: quita < > { }', () => {
    expect(filtrarCampo('textoLibre', 'hielo <b>{x}</b>')).toBe('hielo bx/b');
  });
});

describe('esquemas del servidor', () => {
  it('nombre de persona válido e inválido', () => {
    expect(nombrePersonaSchema.parse('  Mariela   Rojas ')).toBe('Mariela Rojas');
    expect(nombrePersonaSchema.safeParse('M4ri3la').success).toBe(false);
    expect(nombrePersonaSchema.safeParse("<img src=x onerror=alert(1)>").success).toBe(false);
  });
  it('nombre de cosa admite números y signos comunes', () => {
    expect(nombreCosaSchema.parse('Pool 9 pies (VIP) #2')).toBe('Pool 9 pies (VIP) #2');
    expect(nombreCosaSchema.parse('Billar & Bar')).toBe('Billar & Bar');
    expect(nombreCosaSchema.safeParse("Mesa'; DROP TABLE mesa;--").success).toBe(false);
  });
  it('código en mayúsculas sin espacios', () => {
    expect(codigoSchema.parse('c1')).toBe('C1');
    expect(codigoSchema.safeParse('C 1').success).toBe(false);
  });
  it('teléfono boliviano de 7 u 8 dígitos', () => {
    expect(telefonoSchema.safeParse('77123456').success).toBe(true);
    expect(telefonoSchema.safeParse('3364521').success).toBe(true);
    expect(telefonoSchema.safeParse('123').success).toBe(false);
    expect(telefonoSchema.safeParse('7712345a').success).toBe(false);
  });
  it('texto libre rechaza etiquetas', () => {
    expect(textoLibreSchema.safeParse('Pagó con billete de 200').success).toBe(true);
    expect(textoLibreSchema.safeParse('<script>alert(1)</script>').success).toBe(false);
  });
});
