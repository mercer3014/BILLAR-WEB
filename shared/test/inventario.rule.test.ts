import { describe, expect, it } from 'vitest';
import { costoTrasEntrada, costoTrasSalida, costoUnitarioBase, recetaTieneCiclo } from '../src/rules/inventario.rule.js';
import { ajusteInventarioSchema, conteoInventarioSchema, crearProductoSchema } from '../src/schemas/inventario.schema.js';

const ID = '01950000-0000-7000-8000-000000000001';
const OTRO = '01950000-0000-7000-8000-000000000002';

const productoSimple = {
  codigo: 'p001',
  nombre: 'Paceña',
  categoriaId: ID,
  unidadMedidaId: OTRO,
  tipo: 'SIMPLE' as const,
  precio: 18,
  costo: 12.75,
  controlaStock: true,
  stockMinimo: 24,
};

describe('Costo promedio ponderado', () => {
  it('promedia una compra con el stock que ya había', () => {
    expect(costoTrasEntrada('10.000', '12.0000', '10.000', '18.0000')).toEqual({
      stock: '20.000',
      costo: '15.0000',
    });
    expect(costoTrasEntrada('46.000', '12.7500', '24.000', '10.0000')).toEqual({
      stock: '70.000',
      costo: '11.8071',
    });
  });

  it('sin stock previo, el costo es el de la entrada', () => {
    expect(costoTrasEntrada('0.000', '99.0000', '5.000', '10.0000')).toEqual({
      stock: '5.000',
      costo: '10.0000',
    });
  });

  it('anular la compra devuelve el costo anterior y rechaza si el stock no alcanza', () => {
    expect(costoTrasSalida('20.000', '15.0000', '10.000', '18.0000')).toEqual({
      stock: '10.000',
      costo: '12.0000',
    });
    expect(costoTrasSalida('5.000', '15.0000', '10.000', '18.0000')).toBeNull();
    expect(costoTrasSalida('10.000', '12.0000', '10.000', '12.0000')).toEqual({
      stock: '0.000',
      costo: '0.0000',
    });
  });

  it('pasa el costo de la presentación a la unidad base', () => {
    expect(costoUnitarioBase('22.0000', '20.000')).toBe('1.1000');
    expect(costoUnitarioBase('12.7500', '1.000')).toBe('12.7500');
  });
});

describe('Recetas', () => {
  it('detecta un ciclo y acepta una cadena', () => {
    expect(recetaTieneCiclo('A', ['A'], [])).toBe(true);
    expect(recetaTieneCiclo('A', ['B'], [{ padre: 'B', hijo: 'A' }])).toBe(true);
    expect(recetaTieneCiclo('A', ['B'], [{ padre: 'B', hijo: 'C' }])).toBe(false);
  });
});

describe('Esquemas de inventario', () => {
  it('un combo sin componentes no pasa, y un simple con componentes tampoco', () => {
    expect(crearProductoSchema.safeParse({ ...productoSimple, codigo: 'p-1' }).success).toBe(true);
    expect(crearProductoSchema.safeParse({ ...productoSimple, tipo: 'COMBO', componentes: [] }).success).toBe(false);
    expect(
      crearProductoSchema.safeParse({
        ...productoSimple,
        componentes: [{ productoId: ID, cantidad: 1 }],
      }).success,
    ).toBe(false);
  });

  it('el conteo rechaza el mismo producto dos veces', () => {
    const linea = { productoId: ID, stockContado: 3 };
    expect(conteoInventarioSchema.safeParse({ lineas: [linea, linea] }).success).toBe(false);
    expect(conteoInventarioSchema.safeParse({ lineas: [linea] }).success).toBe(true);
    expect(ajusteInventarioSchema.safeParse({ productoId: ID, clase: 'MERMA', cantidad: 0, motivo: 'Se rompió' }).success).toBe(
      false,
    );
  });
});
