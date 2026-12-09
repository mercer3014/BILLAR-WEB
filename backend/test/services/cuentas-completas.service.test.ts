import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { ComprobantesModel } from '../../src/models/comprobantes.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { ComprobantesService } from '../../src/services/comprobantes.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';
import {
  BARRA_ID,
  CERVEZA_ID,
  CLIENTE_ID,
  CTX,
  EFECTIVO_ID,
  INICIO,
  MESA_ID,
  OTRA_MESA_ID,
  QR_ID,
  SUC_ID,
  crearEntorno,
  dec,
  enEfectivo,
  luego,
  mesaConCerveza,
  type Fila,
} from '../apoyo/base-cuentas.js';

// 60 min a Bs 20 + una cerveza de Bs 18 = Bs 38
const AL_COBRAR = luego(60);
const MOTIVO = { motivo: 'El cliente se fue' };

const CON_FIADO: ContextoSolicitud = { ...CTX, permisos: { 'cuentas.cobrar': 'true', 'cuentas.fiar': 'true' } };
const fiado = { pagos: [], fiado: { clienteId: CLIENTE_ID } };

/** Cobro mixto: QR Bs 30 (por verificar) y efectivo Bs 8. */
async function cobradaConQr() {
  const entorno = await mesaConCerveza();
  await entorno.cobros.cobrar(
    CTX,
    entorno.cuentaId,
    { pagos: [{ metodoPagoId: QR_ID, monto: 30, referencia: 'A1' }, { metodoPagoId: EFECTIVO_ID, montoRecibido: 8 }] },
    'clave-qr-0001',
    AL_COBRAR,
  );
  const qr = entorno.base.pagos.find((p) => p.metodo_pago_id === QR_ID)!;
  return { ...entorno, qrId: qr.id as string };
}

describe('Anular cuenta', () => {
  it('devuelve el stock, deja la partida anulada y libera la mesa, sin borrar nada', async () => {
    const { cuentas, sesiones, base, cuentaId } = await mesaConCerveza();

    const r = await cuentas.anular(CTX, cuentaId, MOTIVO, luego(20));

    expect(r).toMatchObject({ cuentaId, mesaId: MESA_ID });
    expect(base.cuentas[0]).toMatchObject({
      estado: 'ANULADA',
      motivo_anulacion: MOTIVO.motivo,
      anulada_por_id: CTX.usuarioId,
    });
    expect(base.items[0]).toMatchObject({ estado: 'ANULADO' });
    expect(base.productos[0]!.stock_actual.toNumber()).toBe(3);
    expect(base.movimientos.map((m) => m.tipo)).toEqual(['VENTA', 'ANULACION_VENTA']);
    expect(base.sesiones[0]).toMatchObject({ estado: 'ANULADA', minutos_cobrados: 0 });
    expect(base.pagos).toHaveLength(0);
    await expect(sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, luego(21))).resolves.toBeDefined();
  });

  it('con un pago confirmado da 409 y no devuelve nada', async () => {
    const { cuentas, pagos, base, cuentaId, qrId } = await cobradaConQr();
    const conPagoConfirmado = { codigo: 'CUENTA_CON_PAGOS', estadoHttp: HttpStatus.CONFLICT };
    await expect(cuentas.anular(CTX, cuentaId, MOTIVO, luego(61))).rejects.toMatchObject(conPagoConfirmado);

    // Reabierta al rechazar el QR: sigue teniendo los Bs 8 en efectivo
    await pagos.rechazar(CTX, qrId, MOTIVO, luego(62));
    await expect(cuentas.anular(CTX, cuentaId, MOTIVO, luego(63))).rejects.toMatchObject(conPagoConfirmado);
    expect(base.productos[0]!.stock_actual.toNumber()).toBe(2);
    expect(base.cuentas[0]!.estado).toBe('ABIERTA');
  });
});

describe('Fiado', () => {
  it('sobre el límite del cliente da 409 y no cambia nada', async () => {
    const { cobros, base, cuentaId } = await mesaConCerveza();
    base.clientes[0]!.limite_credito = dec('37.99');

    await expect(cobros.cobrar(CON_FIADO, cuentaId, fiado, 'clave-fia-0001', AL_COBRAR)).rejects.toMatchObject({
      codigo: 'LIMITE_CREDITO',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(base.cuentas[0]).toMatchObject({ estado: 'ABIERTA', cliente_id: null });
    expect(base.sesiones[0]!.estado).toBe('EN_JUEGO');
    expect(base.items.filter((i) => i.tipo === 'TIEMPO')).toHaveLength(0);
    expect(base.claves).toHaveLength(0);
  });

  it('con pago parcial deja la cuenta a crédito con su saldo, y la deuda cuenta para el siguiente', async () => {
    const { cobros, sesiones, base, cuentaId } = await mesaConCerveza();
    const r = await cobros.cobrar(
      CON_FIADO,
      cuentaId,
      { pagos: [{ metodoPagoId: EFECTIVO_ID, montoRecibido: 8 }], fiado: { clienteId: CLIENTE_ID } },
      'clave-fia-0002',
      AL_COBRAR,
    );

    expect(r).toMatchObject({ estado: 'CREDITO', cambio: 0, fiado: { monto: 30, deudaTotal: 30 } });
    expect(base.cuentas[0]).toMatchObject({ estado: 'CREDITO', cliente_id: CLIENTE_ID });
    expect(base.cuentas[0]!.saldo.toNumber()).toBe(30);
    expect(base.cuentas[0]!.total_pagado.toNumber()).toBe(8);
    expect(base.pagos).toHaveLength(1);
    expect(base.comprobantes[0]!.contenido.fiado).toMatchObject({ cliente: 'Rolando M.', monto: 30 });

    // La mesa quedó libre; otra partida de Bs 20 ya no entra: debe 30 de 50
    const otra = await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, luego(61));
    await expect(cobros.cobrar(CON_FIADO, otra.cuentaId, fiado, 'clave-fia-0003', luego(121))).resolves.toMatchObject({
      fiado: { monto: 20, deudaTotal: 50 },
    });
    const tercera = await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, luego(122));
    await expect(
      cobros.cobrar(CON_FIADO, tercera.cuentaId, fiado, 'clave-fia-0004', luego(180)),
    ).rejects.toMatchObject({ codigo: 'LIMITE_CREDITO' });
  });

  it('sin cuentas.fiar da 403; si los pagos cubren todo no hay nada que fiar', async () => {
    const { cobros, base, cuentaId } = await mesaConCerveza();
    await expect(cobros.cobrar(CTX, cuentaId, fiado, 'clave-fia-0005', AL_COBRAR)).rejects.toMatchObject({
      codigo: 'SIN_PERMISO',
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    await expect(
      cobros.cobrar(CON_FIADO, cuentaId, { ...enEfectivo(38), fiado: { clienteId: CLIENTE_ID } }, 'clave-fia-0006', AL_COBRAR),
    ).rejects.toMatchObject({ codigo: 'FIADO_SIN_SALDO', estadoHttp: HttpStatus.BAD_REQUEST });
    expect(base.pagos).toHaveLength(0);
  });
});

describe('Descuentos', () => {
  const conLimite = (limite: string): ContextoSolicitud => ({ ...CTX, permisos: { 'cuentas.descuento': limite } });
  const porcentaje = (valor: number, itemId?: string) => ({
    tipo: 'PORCENTAJE' as const,
    valor,
    motivo: 'Cliente frecuente',
    ...(itemId ? { itemId } : {}),
  });

  it('a la cuenta: recalcula el total con el tiempo del momento y se cobra con él', async () => {
    const { cuentas, cobros, base, cuentaId } = await mesaConCerveza();

    const detalle = await cuentas.descontar(conLimite('10'), cuentaId, porcentaje(10), AL_COBRAR);

    expect(detalle.totales).toMatchObject({ descuento: 3.8, total: 34.2, saldo: 34.2 });
    expect(base.descuentos[0]).toMatchObject({ item_id: null, tipo: 'PORCENTAJE', solicitado_por_id: CTX.usuarioId });
    await expect(cobros.cobrar(CTX, cuentaId, enEfectivo(34.2), 'clave-des-0001', AL_COBRAR)).resolves.toMatchObject({
      total: 34.2,
      cambio: 0,
    });
    expect(base.comprobantes[0]!.contenido).toMatchObject({ subtotal: 38, descuentoTotal: 3.8, total: 34.2 });
  });

  it('el límite del permiso cuenta lo ya descontado: no se junta de a poco', async () => {
    const { cuentas, base, cuentaId } = await mesaConCerveza();
    const excedido = { codigo: 'LIMITE_DESCUENTO', estadoHttp: HttpStatus.FORBIDDEN };

    await expect(cuentas.descontar(conLimite('5'), cuentaId, porcentaje(6), AL_COBRAR)).rejects.toMatchObject(excedido);
    await expect(
      cuentas.descontar(conLimite('5'), cuentaId, { tipo: 'MONTO', valor: 2, motivo: 'Redondeo' }, AL_COBRAR),
    ).rejects.toMatchObject(excedido);
    expect(base.descuentos).toHaveLength(0);

    await cuentas.descontar(conLimite('5'), cuentaId, porcentaje(5), AL_COBRAR);
    await expect(cuentas.descontar(conLimite('5'), cuentaId, porcentaje(1), AL_COBRAR)).rejects.toMatchObject(excedido);
    // Quien tiene más límite sí puede sumar
    await expect(cuentas.descontar(conLimite('20'), cuentaId, porcentaje(5), AL_COBRAR)).resolves.toBeDefined();
  });

  it('a un ítem: si el ítem se anula, su descuento deja de contar', async () => {
    const { cuentas, base, cuentaId } = await mesaConCerveza();
    const itemId = base.items[0]!.id;
    const propietario = { ...CTX, esPropietario: true };

    const conDescuento = await cuentas.descontar(propietario, cuentaId, porcentaje(50, itemId), luego(6));
    expect(conDescuento.items[0]).toMatchObject({ subtotal: 18, descuento: 9 });
    expect(base.cuentas[0]!.total.toNumber()).toBe(9);

    // No puede descontar más de lo que queda del ítem
    await expect(
      cuentas.descontar(propietario, cuentaId, { itemId, tipo: 'MONTO', valor: 10, motivo: 'De más' }, luego(7)),
    ).rejects.toMatchObject({ codigo: 'DESCUENTO_INVALIDO', estadoHttp: HttpStatus.BAD_REQUEST });

    const despues = await cuentas.anularItem(CTX, cuentaId, itemId, MOTIVO, luego(8));
    expect(despues.descuentos).toEqual([]);
    expect(base.cuentas[0]!.descuento_total.toNumber()).toBe(0);
  });
});

describe('Pago QR: confirmar o rechazar', () => {
  it('confirmar lo deja CONFIRMADO; una segunda decisión da 409', async () => {
    const { pagos, base, qrId } = await cobradaConQr();

    await expect(pagos.confirmar(CTX, qrId, luego(65))).resolves.toMatchObject({
      estado: 'CONFIRMADO',
      estadoCuenta: 'COBRADA',
      saldo: 0,
    });
    expect(base.pagos[0]).toMatchObject({ estado: 'CONFIRMADO', confirmado_por_id: CTX.usuarioId });
    await expect(pagos.rechazar(CTX, qrId, MOTIVO, luego(66))).rejects.toMatchObject({
      codigo: 'PAGO_YA_VERIFICADO',
      estadoHttp: HttpStatus.CONFLICT,
    });
  });

  it('rechazar reabre la cuenta sin mesa, con saldo, y se cobra con otro método', async () => {
    const { pagos, cobros, sesiones, base, cuentaId, qrId } = await cobradaConQr();
    // La mesa ya está ocupada por otros
    await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, luego(61));

    await expect(pagos.rechazar(CTX, qrId, MOTIVO, luego(65))).resolves.toMatchObject({
      estado: 'RECHAZADO',
      estadoCuenta: 'ABIERTA',
      saldo: 30,
    });
    expect(base.cuentas[0]).toMatchObject({ estado: 'ABIERTA', mesa_id: null, cerrada_en: null });
    expect(base.cuentas[0]!.observacion).toContain('Pool 3');
    expect(base.comprobantes[0]!.estado).toBe('ANULADO');
    expect(base.pagos[0]).toMatchObject({ estado: 'RECHAZADO', motivo_anulacion: MOTIVO.motivo });

    const r = await cobros.cobrar(CTX, cuentaId, { ...enEfectivo(30), totalEsperado: 30 }, 'clave-qr-0002', luego(90));

    expect(r).toMatchObject({ estado: 'COBRADA', total: 38, cambio: 0, mesaId: null });
    expect(base.cuentas[0]!.total_pagado.toNumber()).toBe(38);
    expect(base.items.filter((i) => i.cuenta_id === cuentaId && i.tipo === 'TIEMPO')).toHaveLength(1);
    expect(base.comprobantes.map((c) => c.estado)).toEqual(['ANULADO', 'EMITIDO']);
    expect(base.comprobantes[1]!.contenido).toMatchObject({ mesa: 'Pool 3', total: 38 });
  });

  it('en una cuenta fiada, rechazar el pago aumenta la deuda y la cuenta sigue a crédito', async () => {
    const { cobros, pagos, base, cuentaId } = await mesaConCerveza();
    await cobros.cobrar(
      CON_FIADO,
      cuentaId,
      { pagos: [{ metodoPagoId: QR_ID, monto: 10, referencia: 'B2' }], fiado: { clienteId: CLIENTE_ID } },
      'clave-qr-0003',
      AL_COBRAR,
    );

    await expect(pagos.rechazar(CTX, base.pagos[0]!.id, MOTIVO, luego(65))).resolves.toMatchObject({
      estadoCuenta: 'CREDITO',
      saldo: 38,
    });
  });
});

describe('Traspaso de mesa', () => {
  it('mueve la partida y la cuenta; el tiempo sigue desde que se abrió', async () => {
    const { sesiones, cuentas, base, cuentaId, sesionId, tiempoReal } = await mesaConCerveza();

    const r = await sesiones.traspasar(CTX, sesionId, { mesaDestinoId: OTRA_MESA_ID }, luego(30));

    expect(r).toMatchObject({ mesaOrigenId: MESA_ID, mesaId: OTRA_MESA_ID });
    expect(base.sesiones[0]).toMatchObject({ mesa_id: OTRA_MESA_ID, estado: 'EN_JUEGO', inicia_en: INICIO });
    expect(base.cuentas[0]!.mesa_id).toBe(OTRA_MESA_ID);
    expect(base.traspasos[0]).toMatchObject({ mesa_origen_id: MESA_ID, mesa_destino_id: OTRA_MESA_ID });
    expect((await cuentas.obtener(CTX, cuentaId, AL_COBRAR)).totales).toMatchObject({ tiempo: 20, total: 38 });
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'salon:mesa', { mesaId: OTRA_MESA_ID });
    // La mesa de origen quedó libre
    await expect(sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, luego(31))).resolves.toBeDefined();
  });

  it('a una mesa ocupada o que no cobra tiempo da 409 y nada se mueve', async () => {
    const { sesiones, base, sesionId } = await mesaConCerveza();
    await sesiones.abrir(CTX, OTRA_MESA_ID, { modalidad: 'LIBRE' }, luego(10));

    await expect(sesiones.traspasar(CTX, sesionId, { mesaDestinoId: OTRA_MESA_ID })).rejects.toMatchObject({
      codigo: 'MESA_OCUPADA',
      estadoHttp: HttpStatus.CONFLICT,
    });
    await expect(sesiones.traspasar(CTX, sesionId, { mesaDestinoId: BARRA_ID })).rejects.toMatchObject({
      codigo: 'MESA_SIN_TIEMPO',
    });
    await expect(sesiones.traspasar(CTX, sesionId, { mesaDestinoId: MESA_ID })).rejects.toMatchObject({
      codigo: 'MISMA_MESA',
    });
    expect(base.sesiones[0]!.mesa_id).toBe(MESA_ID);
    expect(base.traspasos).toHaveLength(0);
  });
});

describe('Ticket', () => {
  async function conTicket() {
    const entorno = crearEntorno();
    const { cuentaId } = await entorno.sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, INICIO);
    await entorno.cuentas.agregarItem(CTX, cuentaId, { productoId: CERVEZA_ID, cantidad: 1 }, luego(5));
    await entorno.cobros.cobrar(CTX, cuentaId, enEfectivo(50), 'clave-tic-0001', AL_COBRAR);
    const guardado = entorno.base.comprobantes[0] as Fila;

    const modelo = {
      ticketDeCuenta: async () => ({ ...guardado }),
      marcarImpreso: vi.fn(async (_s: string, _id: string, soloPrimera: boolean) => {
        if (soloPrimera && guardado.veces_impreso > 0) return false;
        guardado.veces_impreso += 1;
        return true;
      }),
      anchoPapel: async () => 'MM58',
      opcionesImpresion: async () => ({
        mostrarCliente: true,
        mostrarMesa: true,
        mostrarCajero: true,
        mostrarTiempo: true,
        logo: null,
      }),
    };
    const bitacora = { registrar: vi.fn() };
    const comprobantes = new ComprobantesService(
      modelo as unknown as ComprobantesModel,
      bitacora as unknown as BitacoraService,
    );
    return { comprobantes, guardado, bitacora, cuentaId };
  }

  it('queda registrado al cobrar con todo lo que se imprime', async () => {
    const { guardado } = await conTicket();
    expect(guardado).toMatchObject({ tipo: 'TICKET', numero: 1, veces_impreso: 0 });
    expect(guardado.contenido).toMatchObject({
      negocio: 'BILLAR EL JUNTE',
      mesa: 'Pool 3',
      numeroTicket: 1,
      fecha: AL_COBRAR.toISOString(),
      partidas: [{ minutosJugados: 60, minutosCobrados: 60 }],
      total: 38,
      cambio: 12,
      pagos: [{ metodo: 'Efectivo', monto: 38, recibido: 50, cambio: 12, pendiente: false }],
    });
    expect(guardado.contenido.items).toHaveLength(2);
  });

  it('se imprime una vez; la segunda copia es una reimpresión', async () => {
    const { comprobantes, bitacora, cuentaId } = await conTicket();

    await expect(comprobantes.imprimir(CTX, cuentaId)).resolves.toMatchObject({
      vecesImpreso: 1,
      anchoPapel: 58,
      opciones: { mostrarCliente: true, mostrarMesa: true, logoUrl: null },
    });
    await expect(comprobantes.imprimir(CTX, cuentaId)).rejects.toMatchObject({
      codigo: 'TICKET_YA_IMPRESO',
      estadoHttp: HttpStatus.CONFLICT,
    });
    await expect(comprobantes.reimprimir(CTX, cuentaId)).resolves.toMatchObject({ vecesImpreso: 2 });
    expect(bitacora.registrar).toHaveBeenLastCalledWith(CTX, expect.objectContaining({ accion: 'reimprimir_ticket' }));
  });
});
