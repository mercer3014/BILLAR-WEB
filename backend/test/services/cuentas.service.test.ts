import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { claveDeCobro } from '../../src/controllers/cuentas.controller.js';
import {
  BARRA_ID,
  CERVEZA_ID,
  CTX,
  EFECTIVO_ID,
  FIADO_ID,
  INICIO,
  MESA_ID,
  QR_ID,
  SUC_ID,
  TARIFA,
  crearEntorno,
  dec,
  enEfectivo,
  luego,
  mesaConCerveza,
} from '../apoyo/base-cuentas.js';

describe('Abrir mesa', () => {
  it('una mesa ocupada da 409 y no crea otra cuenta', async () => {
    const { sesiones, base } = crearEntorno();
    await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, INICIO);

    await expect(sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, luego(1))).rejects.toMatchObject({
      codigo: 'MESA_OCUPADA',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(base.cuentas).toHaveLength(1);
    expect(base.sesiones).toHaveLength(1);
  });

  it('guarda la foto de la tarifa, avisa al salón y registra en bitácora', async () => {
    const { sesiones, base, tiempoReal, bitacora } = crearEntorno();
    await sesiones.abrir(CTX, MESA_ID, { modalidad: 'FIJO', minutosContratados: 60 }, INICIO);

    expect(base.sesiones[0]).toMatchObject({ estado: 'EN_JUEGO', minutos_contratados: 60, tarifa_aplicada: TARIFA });
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'salon:mesa', { mesaId: MESA_ID });
    expect(bitacora.registrar).toHaveBeenCalledWith(CTX, expect.objectContaining({ accion: 'abrir_mesa' }));
  });

  it('extiende minutos contratados en partida FIJO', async () => {
    const { sesiones, base, tiempoReal, bitacora } = crearEntorno();
    const { sesionId } = await sesiones.abrir(CTX, MESA_ID, { modalidad: 'FIJO', minutosContratados: 60 }, INICIO);

    const r = await sesiones.extenderTiempo(CTX, sesionId, { minutos: 30 }, INICIO);
    expect(r).toMatchObject({ sesionId, minutosContratados: 90 });
    expect(base.sesiones[0].minutos_contratados).toBe(90);
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'salon:mesa', { mesaId: MESA_ID });
    expect(bitacora.registrar).toHaveBeenCalledWith(CTX, expect.objectContaining({ accion: 'extender_tiempo' }));
  });

  it('no extiende tiempo en partida LIBRE', async () => {
    const { sesiones } = crearEntorno();
    const { sesionId } = await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, INICIO);
    await expect(sesiones.extenderTiempo(CTX, sesionId, { minutos: 30 }, INICIO)).rejects.toMatchObject({
      codigo: 'MODALIDAD_TIEMPO',
    });
  });

  it('sin turno abierto da 409 con un mensaje claro', async () => {
    const { sesiones, base } = crearEntorno();
    base.turno = null;
    await expect(sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' })).rejects.toMatchObject({
      codigo: 'SIN_TURNO',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(base.cuentas).toHaveLength(0);
  });

  it('cada tipo de mesa usa su camino: tiempo o cuenta de consumo', async () => {
    const { sesiones, cuentas } = crearEntorno();
    await expect(sesiones.abrir(CTX, BARRA_ID, { modalidad: 'LIBRE' })).rejects.toMatchObject({ codigo: 'MESA_SIN_TIEMPO' });
    await expect(cuentas.crearConsumo(CTX, { mesaId: MESA_ID })).rejects.toMatchObject({ codigo: 'MESA_COBRA_TIEMPO' });
    await expect(cuentas.crearConsumo(CTX, { mesaId: BARRA_ID })).resolves.toMatchObject({ mesaId: BARRA_ID, numero: 1 });
  });
});

describe('Consumo', () => {
  it('sin stock da 409 y no deja ítem ni movimiento', async () => {
    const { sesiones, cuentas, base } = crearEntorno();
    const { cuentaId } = await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, INICIO);

    await expect(cuentas.agregarItem(CTX, cuentaId, { productoId: CERVEZA_ID, cantidad: 4 })).rejects.toMatchObject({
      codigo: 'SIN_STOCK',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(base.items).toHaveLength(0);
    expect(base.movimientos).toHaveLength(0);
    expect(base.productos[0]!.stock_actual.toNumber()).toBe(3);
  });

  it('agregar descuenta stock y recalcula; anular lo devuelve sin borrar el ítem', async () => {
    const { cuentas, base, cuentaId } = await mesaConCerveza();
    expect(base.productos[0]!.stock_actual.toNumber()).toBe(2);
    expect(base.cuentas[0]!.total.toNumber()).toBe(18);

    const detalle = await cuentas.anularItem(CTX, cuentaId, base.items[0]!.id, { motivo: 'Se marcó mal' }, luego(6));

    expect(detalle.items).toHaveLength(0);
    expect(base.items[0]).toMatchObject({ estado: 'ANULADO', motivo_anulacion: 'Se marcó mal' });
    expect(base.productos[0]!.stock_actual.toNumber()).toBe(3);
    expect(base.movimientos.map((m) => [m.tipo, m.cantidad.toNumber()])).toEqual([
      ['VENTA', -1],
      ['ANULACION_VENTA', 1],
    ]);
    expect(base.cuentas[0]!.total.toNumber()).toBe(0);
  });

  it('un combo descuenta los componentes y al anularlos los devuelve', async () => {
    const papaId = '01950000-0000-7000-8000-000000000801';
    const comboId = '01950000-0000-7000-8000-000000000802';
    const { sesiones, cuentas, base } = crearEntorno();
    base.productos.push({
      id: papaId,
      nombre: 'Papas fritas',
      precio_venta: dec(9),
      costo_promedio: dec(6),
      controla_stock: true,
      stock_actual: dec(10),
      tipo: 'SIMPLE',
      componentes: [],
    });
    base.productos.push({
      id: comboId,
      nombre: 'Combo cerveza y papas',
      precio_venta: dec(25),
      costo_promedio: dec(0),
      controla_stock: false,
      stock_actual: dec(0),
      tipo: 'COMBO',
      componentes: [
        {
          cantidad: dec(2),
          componente: {
            id: CERVEZA_ID,
            nombre: 'Paceña 620 ml',
            tipo: 'SIMPLE',
            costo_promedio: dec('12.75'),
            controla_stock: true,
            stock_actual: dec(3),
          },
        },
        {
          cantidad: dec(1),
          componente: {
            id: papaId,
            nombre: 'Papas fritas',
            tipo: 'SIMPLE',
            costo_promedio: dec(6),
            controla_stock: true,
            stock_actual: dec(10),
          },
        },
      ],
    });
    const { cuentaId } = await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, INICIO);
    await cuentas.agregarItem(CTX, cuentaId, { productoId: comboId, cantidad: 1 }, luego(5));

    const stock = (id: string) => base.productos.find((p) => p.id === id)!.stock_actual.toNumber();
    expect(stock(CERVEZA_ID)).toBe(1);
    expect(stock(papaId)).toBe(9);
    expect(stock(comboId)).toBe(0);
    expect(base.movimientos.map((m) => [m.producto_id, m.tipo, m.cantidad.toNumber()])).toEqual([
      [CERVEZA_ID, 'VENTA', -2],
      [papaId, 'VENTA', -1],
    ]);

    await cuentas.anularItem(CTX, cuentaId, base.items[0]!.id, { motivo: 'No lo querían' }, luego(6));
    expect(stock(CERVEZA_ID)).toBe(3);
    expect(stock(papaId)).toBe(10);
  });
});

describe('Cobrar', () => {
  // 60 min a Bs 20 + una cerveza de Bs 18 = Bs 38
  const AL_COBRAR = luego(60);

  it('cierra el tiempo calculado en el servidor, da el cambio y libera la mesa', async () => {
    const { cobros, base, cuentaId, sesiones } = await mesaConCerveza();
    const r = await cobros.cobrar(CTX, cuentaId, { ...enEfectivo(50), totalEsperado: 38 }, 'clave-0001', AL_COBRAR);

    expect(r).toMatchObject({ total: 38, cambio: 12, mesaId: MESA_ID });
    expect(base.pagos).toHaveLength(1);
    expect(base.pagos[0]).toMatchObject({ estado: 'CONFIRMADO', turno_id: 'turno-1', jornada_id: 'jornada-1' });
    expect(base.pagos[0]!.monto.toFixed(2)).toBe('38.00');
    expect(base.pagos[0]!.cambio.toFixed(2)).toBe('12.00');
    expect(base.sesiones[0]).toMatchObject({ estado: 'FINALIZADA', minutos_jugados: 60, minutos_cobrados: 60 });
    expect(base.items.find((i) => i.tipo === 'TIEMPO')!.subtotal.toNumber()).toBe(20);
    expect(base.cuentas[0]).toMatchObject({ estado: 'COBRADA' });
    // La mesa quedó libre: se puede volver a abrir
    await expect(sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, luego(61))).resolves.toBeDefined();
  });

  it('dos veces con la misma clave deja un solo pago y responde lo mismo', async () => {
    const { cobros, base, bitacora, cuentaId } = await mesaConCerveza();
    const primero = await cobros.cobrar(CTX, cuentaId, enEfectivo(50), 'clave-0002', AL_COBRAR);
    const registros = bitacora.registrar.mock.calls.length;
    const segundo = await cobros.cobrar(CTX, cuentaId, enEfectivo(50), 'clave-0002', luego(90));

    expect(segundo).toEqual(primero);
    expect(base.pagos).toHaveLength(1);
    expect(base.items.filter((i) => i.tipo === 'TIEMPO')).toHaveLength(1);
    expect(base.comprobantes).toHaveLength(1);
    expect(bitacora.registrar).toHaveBeenCalledTimes(registros);
  });

  it('dos envíos a la vez con la misma clave también dejan un solo pago', async () => {
    const { cobros, base, cuentaId } = await mesaConCerveza();
    const [a, b] = await Promise.all([
      cobros.cobrar(CTX, cuentaId, enEfectivo(50), 'clave-0003', AL_COBRAR),
      cobros.cobrar(CTX, cuentaId, enEfectivo(50), 'clave-0003', AL_COBRAR),
    ]);
    expect(b).toEqual(a);
    expect(base.pagos).toHaveLength(1);
  });

  it('la misma clave con otro contenido, u otra clave sobre la cuenta cobrada, dan 409', async () => {
    const { cobros, base, cuentaId } = await mesaConCerveza();
    await cobros.cobrar(CTX, cuentaId, enEfectivo(50), 'clave-0004', AL_COBRAR);

    await expect(cobros.cobrar(CTX, cuentaId, enEfectivo(100), 'clave-0004', AL_COBRAR)).rejects.toMatchObject({
      codigo: 'CLAVE_REUTILIZADA',
      estadoHttp: HttpStatus.CONFLICT,
    });
    await expect(cobros.cobrar(CTX, cuentaId, enEfectivo(50), 'clave-0005', AL_COBRAR)).rejects.toMatchObject({
      codigo: 'CUENTA_CERRADA',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(base.pagos).toHaveLength(1);
  });

  it.each([
    ['efectivo que no alcanza', enEfectivo(37.9)],
    ['QR por menos del total', { pagos: [{ metodoPagoId: QR_ID, monto: 30, referencia: 'A1' }] }],
    [
      'pago mixto que no cubre',
      { pagos: [{ metodoPagoId: QR_ID, monto: 30, referencia: 'A1' }, { metodoPagoId: EFECTIVO_ID, montoRecibido: 7.9 }] },
    ],
    ['sin pagos', { pagos: [] }],
  ])('con pagos insuficientes (%s) da 400 y no cambia nada', async (_caso, datos) => {
    const { cobros, base, cuentaId } = await mesaConCerveza();

    await expect(cobros.cobrar(CTX, cuentaId, datos, 'clave-0006', AL_COBRAR)).rejects.toMatchObject({
      codigo: 'PAGO_INSUFICIENTE',
      estadoHttp: HttpStatus.BAD_REQUEST,
    });
    expect(base.pagos).toHaveLength(0);
    expect(base.claves).toHaveLength(0);
    expect(base.comprobantes).toHaveLength(0);
    expect(base.sesiones[0]!.estado).toBe('EN_JUEGO');
    expect(base.cuentas[0]!.estado).toBe('ABIERTA');
    // Tras corregir, la misma clave sirve
    await expect(cobros.cobrar(CTX, cuentaId, enEfectivo(38), 'clave-0006', AL_COBRAR)).resolves.toMatchObject({ cambio: 0 });
  });

  it('si el total cambió respecto del que vio el cajero, no cobra', async () => {
    const { cobros, base, cuentaId } = await mesaConCerveza();
    await expect(
      cobros.cobrar(CTX, cuentaId, { ...enEfectivo(100), totalEsperado: 28 }, 'clave-0007', AL_COBRAR),
    ).rejects.toMatchObject({ codigo: 'TOTAL_CAMBIO', estadoHttp: HttpStatus.CONFLICT });
    expect(base.pagos).toHaveLength(0);
  });

  it('pago mixto: QR queda pendiente y el efectivo cubre el resto', async () => {
    const { cobros, base, cuentaId } = await mesaConCerveza();
    const r = await cobros.cobrar(
      CTX,
      cuentaId,
      { pagos: [{ metodoPagoId: QR_ID, monto: 30, referencia: 'A1' }, { metodoPagoId: EFECTIVO_ID, montoRecibido: 10 }] },
      'clave-0008',
      AL_COBRAR,
    );
    expect(r.cambio).toBe(2);
    expect(base.pagos.map((p) => [p.estado, p.monto.toNumber(), p.clave_idempotencia])).toEqual([
      ['PENDIENTE', 30, 'clave-0008'],
      ['CONFIRMADO', 8, null],
    ]);
  });

  it('rechaza fiado como método y un QR sin referencia', async () => {
    const { cobros, cuentaId } = await mesaConCerveza();
    await expect(
      cobros.cobrar(CTX, cuentaId, { pagos: [{ metodoPagoId: FIADO_ID, monto: 38 }] }, 'clave-0009', AL_COBRAR),
    ).rejects.toMatchObject({ codigo: 'METODO_PAGO_INVALIDO' });
    await expect(
      cobros.cobrar(CTX, cuentaId, { pagos: [{ metodoPagoId: QR_ID, monto: 38 }] }, 'clave-0010', AL_COBRAR),
    ).rejects.toMatchObject({ codigo: 'FALTA_REFERENCIA', estadoHttp: HttpStatus.BAD_REQUEST });
  });

  it('el tiempo en pausa no se cobra, aunque se cobre estando en pausa', async () => {
    const { sesiones, cuentas, cobros, base, cuentaId, sesionId } = await mesaConCerveza();
    await sesiones.pausar(CTX, sesionId, luego(30));
    await expect(sesiones.pausar(CTX, sesionId, luego(31))).rejects.toMatchObject({ codigo: 'ESTADO_PARTIDA' });
    await sesiones.reanudar(CTX, sesionId, luego(50));
    await sesiones.pausar(CTX, sesionId, luego(80));

    expect((await cuentas.obtener(CTX, cuentaId, luego(200))).totales).toMatchObject({ tiempo: 20, total: 38 });
    await cobros.cobrar(CTX, cuentaId, enEfectivo(38), 'clave-0011', luego(200));

    expect(base.sesiones[0]).toMatchObject({ minutos_jugados: 60, estado: 'FINALIZADA' });
    expect(base.pausas.every((p) => p.termina_en !== null)).toBe(true);
  });
});

describe('Clave de cobro', () => {
  it('llega en la cabecera o en el cuerpo, y sin ella no se cobra', () => {
    expect(claveDeCobro('abcdefgh', undefined)).toBe('abcdefgh');
    expect(claveDeCobro(undefined, 'abcdefgh')).toBe('abcdefgh');
    for (const [cabecera, cuerpo] of [[undefined, undefined], ['corta', undefined], ['abcdefgh', 'ijklmnop']]) {
      expect(() => claveDeCobro(cabecera, cuerpo)).toThrow(expect.objectContaining({ estadoHttp: HttpStatus.BAD_REQUEST }));
    }
  });
});
