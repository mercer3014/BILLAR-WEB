import { describe, expect, it } from 'vitest';
import { datosSucursalSchema } from '../src/schemas/sucursal.schema.js';

const valida = {
  codigo: 'NOR',
  nombre: 'Sucursal Norte',
  direccion: 'Av. Banzer 100',
  ciudad: 'Santa Cruz',
  telefono: '3 336-4521',
};

describe('datosSucursalSchema', () => {
  it('acepta un código de 3 a 5 letras y lo pone en mayúsculas', () => {
    const r = datosSucursalSchema.safeParse({ ...valida, codigo: 'nor' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.codigo).toBe('NOR');
  });

  it('acepta un código ya usado con dígito, como P3K', () => {
    expect(datosSucursalSchema.safeParse({ ...valida, codigo: 'p3k' }).success).toBe(true);
  });

  it('rechaza menos de 3 o más de 5 caracteres', () => {
    expect(datosSucursalSchema.safeParse({ ...valida, codigo: 'AB' }).success).toBe(false);
    expect(datosSucursalSchema.safeParse({ ...valida, codigo: 'CENTRO' }).success).toBe(false);
  });

  it('convierte teléfono y dirección vacíos en nulo', () => {
    const r = datosSucursalSchema.safeParse({ ...valida, telefono: '', direccion: '   ', ciudad: '' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.telefono).toBeNull();
      expect(r.data.direccion).toBeNull();
      expect(r.data.ciudad).toBeNull();
    }
  });
});
