import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { VentasService } from '../../src/services/ventas.service.js';
import {
  CERVEZA_ID,
  CTX,
  crearEntorno,
  dec,
  luego,
} from '../apoyo/base-cuentas.js';

function servicioVentas(entorno: ReturnType<typeof crearEntorno>) {
  return new VentasService(
    {
      jornadaAbierta: async () => ({ id: 'jornada-1', fecha_operativa: new Date('2026-11-28') }),
      listar: async () => ({ filas: [], total: 0 }),
    } as never,
    {
      buscarSucursal: async () => ({
        id: 'suc',
        zona_horaria: 'America/La_Paz',
        hora_corte_jornada: new Date('1970-01-01T06:00:00.000Z'),
      }),
    } as never,
    entorno.cuentas,
  );
}

describe('Ventas de mostrador', () => {
  it('con dos productos descuenta stock', async () => {
    const entorno = crearEntorno();
    const ventas = servicioVentas(entorno);
    const papaId = '01950000-0000-7000-8000-000000000801';
    entorno.base.productos.push({
      id: papaId,
      nombre: 'Papas',
      tipo: 'SIMPLE',
      precio_venta: dec(9),
      costo_promedio: dec(5),
      controla_stock: true,
      stock_actual: dec(10),
    });
    const detalle = await ventas.crear(
      CTX,
      {
        items: [
          { productoId: CERVEZA_ID, cantidad: 1 },
          { productoId: papaId, cantidad: 2 },
        ],
      },
      undefined,
      luego(1),
    );
    expect(detalle.origen).toBe('MOSTRADOR');
    expect(detalle.mesa).toBeNull();
    expect(detalle.items).toHaveLength(2);
    expect(entorno.base.productos[0]!.stock_actual.toNumber()).toBe(2);
    expect(entorno.base.productos[1]!.stock_actual.toNumber()).toBe(8);
    expect(entorno.bitacora.registrar).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({ modulo: 'ventas', accion: 'crear' }),
    );
  });

  it('sin stock no crea nada', async () => {
    const entorno = crearEntorno();
    const ventas = servicioVentas(entorno);
    await expect(
      ventas.crear(CTX, { items: [{ productoId: CERVEZA_ID, cantidad: 50 }] }, undefined, luego(2)),
    ).rejects.toMatchObject({ codigo: 'SIN_STOCK', estadoHttp: HttpStatus.CONFLICT });
    expect(entorno.base.cuentas).toHaveLength(0);
    expect(entorno.base.items).toHaveLength(0);
  });

  it('sin turno da 409', async () => {
    const entorno = crearEntorno();
    entorno.base.turno = null;
    const ventas = servicioVentas(entorno);
    await expect(
      ventas.crear(CTX, { items: [{ productoId: CERVEZA_ID, cantidad: 1 }] }, undefined, luego(3)),
    ).rejects.toMatchObject({ codigo: 'SIN_TURNO', estadoHttp: HttpStatus.CONFLICT });
    expect(entorno.base.cuentas).toHaveLength(0);
  });

  it('idempotencia devuelve la misma cuenta', async () => {
    const entorno = crearEntorno();
    const ventas = servicioVentas(entorno);
    const cuerpo = { items: [{ productoId: CERVEZA_ID, cantidad: 1 }], claveIdempotencia: 'clave-vt-01' };
    const ahora = luego(4);
    const uno = await ventas.crear(CTX, cuerpo, 'clave-vt-01', ahora);
    const dos = await ventas.crear(CTX, cuerpo, 'clave-vt-01', ahora);
    expect(dos.id).toBe(uno.id);
    expect(entorno.base.cuentas).toHaveLength(1);
    expect(entorno.base.items).toHaveLength(1);
  });
});