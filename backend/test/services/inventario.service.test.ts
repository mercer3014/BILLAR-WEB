import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { crearProductoSchema, registrarCompraSchema } from '@taco/shared';
import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { ComprasModel, OperacionesCompra } from '../../src/models/compras.model.js';
import type { FichaFila, OperacionesCatalogo, ProductosModel } from '../../src/models/productos.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { ComprasService } from '../../src/services/compras.service.js';
import { ProductosService } from '../../src/services/productos.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const SUC = '01950000-0000-7000-8000-000000000010';
const CAT = '01950000-0000-7000-8000-000000000020';
const UND = '01950000-0000-7000-8000-000000000030';
const PROD = '01950000-0000-7000-8000-000000000040';
const PROV = '01950000-0000-7000-8000-000000000050';

const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000100',
  organizacionId: '01950000-0000-7000-8000-000000000001',
  sucursalId: SUC,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: {},
  ip: null,
  agenteUsuario: null,
};

const dec = (v: number | string) => new Prisma.Decimal(v);

describe('Catálogo', () => {
  it('un código repetido en la sucursal da 409 y no crea otro producto', async () => {
    const guardados: { id: string; codigo: string }[] = [];
    const op = {
      bloquearCodigo: async () => undefined,
      codigoOcupado: async (codigo: string) => guardados.some((p) => p.codigo === codigo),
      buscarCategoria: async () => ({ id: CAT, nombre: 'Cervezas', orden: 0, estado: 'ACTIVO' as const }),
      buscarUnidad: async () => ({ id: UND }),
      crearProducto: async (datos: { codigo: string }) => {
        const id = `p-${guardados.length + 1}`;
        guardados.push({ id, codigo: datos.codigo });
        return { id };
      },
      reemplazarComponentes: async () => undefined,
      leerFicha: async (id: string) => {
        const p = guardados.find((x) => x.id === id);
        return {
          id,
          codigo: p?.codigo ?? '',
          codigo_barras: null,
          nombre: 'Paceña',
          descripcion: null,
          tipo: 'SIMPLE',
          precio_venta: dec(18),
          costo_promedio: dec('12.75'),
          controla_stock: true,
          stock_actual: dec(0),
          stock_minimo: dec(24),
          estado: 'ACTIVO',
          version: 1,
          categoria: { id: CAT, nombre: 'Cervezas' },
          unidad_medida: { id: UND, codigo: 'UND', nombre: 'Unidad', abreviatura: 'u' },
          imagen: null,
          componentes: [],
          presentaciones: [],
        } as unknown as FichaFila;
      },
    };
    const modelo = {
      transaccion: async <T>(_s: string, fn: (op: OperacionesCatalogo) => Promise<T>) => fn(op as unknown as OperacionesCatalogo),
    } as unknown as ProductosModel;
    const servicio = new ProductosService(modelo, { registrar: vi.fn() } as unknown as BitacoraService);
    const datos = crearProductoSchema.parse({
      codigo: 'p001',
      nombre: 'Paceña',
      categoriaId: CAT,
      unidadMedidaId: UND,
      tipo: 'SIMPLE',
      precio: 18,
      costo: 12.75,
      controlaStock: true,
      stockMinimo: 24,
    });

    await servicio.crear(CTX, datos);
    await expect(servicio.crear(CTX, datos)).rejects.toMatchObject({
      codigo: 'CODIGO_DUPLICADO',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(guardados).toHaveLength(1);
  });
});

describe('Compras', () => {
  it('suma el stock, recalcula el costo promedio y al anular vuelve atrás', async () => {
    const producto = { nombre: 'Paceña', stock: dec(10), costo: dec(12), controla: true, tipo: 'SIMPLE', estado: 'ACTIVO' };
    const compras: {
      id: string;
      numero: number;
      fecha: Date;
      numero_documento: string | null;
      condicion: 'CONTADO';
      subtotal: Prisma.Decimal;
      descuento: Prisma.Decimal;
      total: Prisma.Decimal;
      saldo: Prisma.Decimal;
      estado: 'REGISTRADA' | 'ANULADA';
      motivo_anulacion: string | null;
      proveedor: { id: string; razon_social: string };
      items: {
        id: string;
        producto_id: string;
        presentacion_id: string | null;
        cantidad: Prisma.Decimal;
        factor: Prisma.Decimal;
        cantidad_base: Prisma.Decimal;
        costo_unitario: Prisma.Decimal;
        subtotal: Prisma.Decimal;
        producto: { nombre: string };
      }[];
    }[] = [];
    let serie = 0;

    const op: OperacionesCompra = {
      bloquearProductos: async () => undefined,
      bloquearProducto: async (id) =>
        id === PROD
          ? {
              id,
              nombre: producto.nombre,
              tipo: 'SIMPLE',
              controla_stock: producto.controla,
              estado: 'ACTIVO',
              stock_actual: producto.stock,
              costo_promedio: producto.costo,
            }
          : null,
      fijarSaldo: async (_id, stock, costo) => {
        producto.stock = stock;
        producto.costo = costo;
      },
      movimiento: async () => undefined,
      buscarProveedor: async () => ({ id: PROV, razon_social: 'Distribuidora Paceña', estado: 'ACTIVO', dias_credito: 0 }),
      buscarPresentacion: async () => null,
      siguienteNumero: async () => 1,
      crearCompra: async (datos) => {
        const compra = {
          id: 'compra-1',
          numero: datos.numero,
          fecha: datos.fecha,
          numero_documento: datos.numero_documento,
          condicion: datos.condicion as 'CONTADO',
          subtotal: datos.subtotal,
          descuento: datos.descuento,
          total: datos.total,
          saldo: datos.saldo,
          estado: 'REGISTRADA' as const,
          motivo_anulacion: null,
          proveedor: { id: PROV, razon_social: 'Distribuidora Paceña' },
          items: [],
        };
        compras.push(compra);
        return { id: compra.id, numero: compra.numero };
      },
      crearItem: async (compraId, datos) => {
        const id = `item-${(serie += 1)}`;
        compras.find((c) => c.id === compraId)?.items.push({
          id,
          producto_id: datos.producto_id,
          presentacion_id: datos.presentacion_id,
          cantidad: datos.cantidad,
          factor: datos.factor,
          cantidad_base: datos.cantidad_base,
          costo_unitario: datos.costo_unitario,
          subtotal: datos.subtotal,
          producto: { nombre: producto.nombre },
        });
        return { id };
      },
      bloquearCompra: async (id) => compras.find((c) => c.id === id) ?? null,
      anular: async (id) => {
        const compra = compras.find((c) => c.id === id && c.estado === 'REGISTRADA');
        if (!compra) return false;
        compra.estado = 'ANULADA';
        return true;
      },
      pagosVigentes: async () => 0,
    };

    const modelo = {
      transaccion: async <T>(_s: string, fn: (operacion: OperacionesCompra) => Promise<T>) => fn(op),
    } as unknown as ComprasModel;
    const servicio = new ComprasService(modelo, { registrar: vi.fn() } as unknown as BitacoraService);
    const datos = registrarCompraSchema.parse({
      proveedorId: PROV,
      fecha: '2026-11-29',
      condicion: 'CONTADO',
      items: [{ productoId: PROD, cantidad: 10, costoUnitario: 18 }],
    });

    const creada = await servicio.registrar(CTX, datos);
    expect(creada.total).toBe(180);
    expect(producto.stock.toFixed(3)).toBe('20.000');
    expect(producto.costo.toFixed(4)).toBe('15.0000');

    await servicio.anular(CTX, creada.id, { motivo: 'Factura equivocada' });
    expect(producto.stock.toFixed(3)).toBe('10.000');
    expect(producto.costo.toFixed(4)).toBe('12.0000');
    expect(compras[0]?.estado).toBe('ANULADA');
  });
});
