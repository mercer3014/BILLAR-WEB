import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  BARRA_ID,
  CERVEZA_ID,
  CTX,
  dec,
  luego,
  crearEntorno,
  mesaConCerveza,
} from '../apoyo/base-cuentas.js';

const CON_COBRAR = { ...CTX, permisos: { 'cuentas.cobrar': 'true', 'cuentas.agregar_item': 'true' } };

async function dosCervezas() {
  const entorno = await mesaConCerveza();
  const itemId = entorno.base.items[0]!.id as string;
  entorno.base.items[0]!.cantidad = dec(5);
  entorno.base.items[0]!.subtotal = dec(90);
  return { ...entorno, itemId };
}

describe('Dividir cuenta', () => {
  it('divide parcialmente y deja totales correctos en ambas cuentas', async () => {
    const { cuentas, base, cuentaId, itemId } = await dosCervezas();

    const r = await cuentas.dividir(
      CON_COBRAR,
      cuentaId,
      { items: [{ itemId, cantidad: 2 }], claveIdempotencia: 'clave-div-01' },
      'clave-div-01',
      luego(10),
    );

    expect(r.nueva.totales.consumo).toBe(36);
    expect(r.nueva.totales.saldo).toBe(36);
    expect(r.original.totales.consumo).toBe(54);
    expect(r.nueva.cuentaOrigenNumero).toBe(r.original.numero);
    expect(r.original.mesa).not.toBeNull();
    expect(r.nueva.mesa).toBeNull();
    expect(r.nueva.origen).toBe('MOSTRADOR');
    expect(base.items.filter((i) => i.estado === 'ACTIVO')).toHaveLength(2);
    expect(base.cuentas).toHaveLength(2);
    // El original se anula (la base no deja editar ítems) y se rehace en dos: movido + restante
    const original = base.items.find((i) => i.id === itemId)!;
    expect(original.estado).toBe('ANULADO');
    expect(original.cuenta_id).toBe(cuentaId);
    const restante = base.items.find((i) => i.estado === 'ACTIVO' && i.cuenta_id === cuentaId && i.tipo === 'PRODUCTO')!;
    expect(restante.cantidad.toNumber()).toBe(3);
    // Kardex: venta original + devolución + una salida por cada ítem nuevo; stock neto igual
    expect(base.movimientos).toHaveLength(4);
  });

  it('mueve un ítem completo sin tocar inventario ni el tiempo', async () => {
    const { cuentas, base, cuentaId } = await mesaConCerveza();
    const itemId = base.items.find((i) => i.cuenta_id === cuentaId && i.estado === 'ACTIVO')!.id as string;

    const r = await cuentas.dividir(
      CON_COBRAR,
      cuentaId,
      { items: [{ itemId, cantidad: 1 }] },
      undefined,
      luego(30),
    );

    expect(base.items.filter((i) => i.estado === 'ACTIVO' && i.cuenta_id === r.nueva.id)).toHaveLength(1);
    expect(r.original.totales.tiempo).toBeGreaterThan(0);
    expect(r.nueva.totales.tiempo).toBe(0);
    expect(base.movimientos).toHaveLength(3);
    expect(base.productos[0]!.stock_actual.toNumber()).toBe(2);
  });

  it('el ítem movido devuelve su stock si luego se anula', async () => {
    const { cuentas, base, cuentaId } = await mesaConCerveza();
    const itemId = base.items.find((i) => i.cuenta_id === cuentaId && i.estado === 'ACTIVO')!.id as string;
    const r = await cuentas.dividir(CON_COBRAR, cuentaId, { items: [{ itemId, cantidad: 1 }] }, undefined, luego(30));
    const movido = base.items.find((i) => i.estado === 'ACTIVO' && i.cuenta_id === r.nueva.id)!;

    await cuentas.anularItem(
      { ...CTX, permisos: { 'cuentas.anular_item': 'true' } },
      r.nueva.id,
      movido.id as string,
      { motivo: 'Se equivocó de cerveza' },
      luego(31),
    );

    expect(base.productos[0]!.stock_actual.toNumber()).toBe(3);
  });

  it('rechaza pagos y descuentos', async () => {
    const { cuentas, base, cuentaId, itemId } = await dosCervezas();
    const otroItem = '01950000-0000-7000-8000-000000000099';

    base.pagos.push({
      id: 'pago-1',
      cuenta_id: cuentaId,
      metodo_pago_id: '01950000-0000-7000-8000-000000000900',
      monto: dec(10),
      monto_recibido: dec(10),
      cambio: dec(0),
      estado: 'CONFIRMADO',
      referencia: null,
      fecha: luego(61),
    });
    await expect(
      cuentas.dividir(CON_COBRAR, cuentaId, { items: [{ itemId, cantidad: 1 }] }, undefined, luego(62)),
    ).rejects.toMatchObject({ codigo: 'CUENTA_CON_PAGOS', estadoHttp: HttpStatus.CONFLICT });

    base.pagos.length = 0;
    await cuentas.descontar(
      { ...CTX, permisos: { 'cuentas.descuento': '100' } },
      cuentaId,
      { tipo: 'PORCENTAJE', valor: 10, motivo: 'Cliente frecuente' },
      luego(63),
    );
    await expect(
      cuentas.dividir(CON_COBRAR, cuentaId, { items: [{ itemId, cantidad: 1 }] }, undefined, luego(64)),
    ).rejects.toMatchObject({ codigo: 'CUENTA_CON_DESCUENTO', estadoHttp: HttpStatus.CONFLICT });
  });

  it('rechaza ítem ajeno, cantidad excedida y vaciar la mesa', async () => {
    const { cuentas, base, cuentaId, itemId } = await dosCervezas();
    const otroItem = '01950000-0000-7000-8000-000000000099';

    await expect(
      cuentas.dividir(CON_COBRAR, cuentaId, { items: [{ itemId: otroItem, cantidad: 1 }] }, undefined, luego(65)),
    ).rejects.toMatchObject({ codigo: 'ITEM_AJENO', estadoHttp: HttpStatus.BAD_REQUEST });

    await expect(
      cuentas.dividir(CON_COBRAR, cuentaId, { items: [{ itemId, cantidad: 99 }] }, undefined, luego(66)),
    ).rejects.toMatchObject({ codigo: 'CANTIDAD_INVALIDA', estadoHttp: HttpStatus.BAD_REQUEST });

    const r = await cuentas.dividir(CON_COBRAR, cuentaId, { items: [{ itemId, cantidad: 5 }] }, undefined, luego(67));
    expect(r.original.totales.consumo).toBe(0);
    expect(r.original.totales.tiempo).toBeGreaterThan(0);
    expect(base.cuentas).toHaveLength(2);
  });

  it('es idempotente con la misma clave', async () => {
    const { cuentas, base, cuentaId } = await mesaConCerveza();
    const itemId = base.items.find((i) => i.cuenta_id === cuentaId && i.estado === 'ACTIVO')!.id as string;
    const cuerpo = { items: [{ itemId, cantidad: 1 }], claveIdempotencia: 'clave-div-idem' };
    const ahora = luego(8);
    const uno = await cuentas.dividir(CON_COBRAR, cuentaId, cuerpo, 'clave-div-idem', ahora);
    const dos = await cuentas.dividir(CON_COBRAR, cuentaId, cuerpo, 'clave-div-idem', ahora);
    expect(dos.nueva.id).toBe(uno.nueva.id);
    expect(base.cuentas).toHaveLength(2);
  });
});

describe('Dividir cuenta en barra (sin tiempo)', () => {
  it('no permite mover todo el consumo si no hay tiempo', async () => {
    const { cuentas, base } = crearEntorno();
    const abierta = await cuentas.crearConsumo(CON_COBRAR, { mesaId: BARRA_ID }, luego(0));
    await cuentas.agregarItem(CON_COBRAR, abierta.cuentaId, { productoId: CERVEZA_ID, cantidad: 1 }, luego(1));
    const itemId = base.items[0]!.id as string;
    await expect(
      cuentas.dividir(CON_COBRAR, abierta.cuentaId, { items: [{ itemId, cantidad: 1 }] }, undefined, luego(2)),
    ).rejects.toMatchObject({ codigo: 'DIVISION_VACIA' });
  });
});