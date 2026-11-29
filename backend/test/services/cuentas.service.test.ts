import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import type { TarifaAplicada } from '@taco/shared';
import { describe, expect, it, vi } from 'vitest';
import { claveDeCobro } from '../../src/controllers/cuentas.controller.js';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { CuentaFila, CuentasModel, OperacionesCuenta } from '../../src/models/cuentas.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { CobrosService } from '../../src/services/cobros.service.js';
import { CuentasService } from '../../src/services/cuentas.service.js';
import { SesionesMesaService } from '../../src/services/sesiones-mesa.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const SUC_ID = '01950000-0000-7000-8000-000000000010';
const MESA_ID = '01950000-0000-7000-8000-000000000600';
const BARRA_ID = '01950000-0000-7000-8000-000000000601';
const CERVEZA_ID = '01950000-0000-7000-8000-000000000800';
const EFECTIVO_ID = '01950000-0000-7000-8000-000000000900';
const QR_ID = '01950000-0000-7000-8000-000000000901';
const FIADO_ID = '01950000-0000-7000-8000-000000000902';

const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000100',
  organizacionId: '01950000-0000-7000-8000-000000000001',
  sucursalId: SUC_ID,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: {},
  ip: null,
  agenteUsuario: null,
};

// Sábado 14:00 en La Paz; Bs 20 la hora todo el día
const INICIO = new Date('2026-11-28T18:00:00.000Z');
const luego = (minutos: number) => new Date(INICIO.getTime() + minutos * 60_000);
const dec = (v: number | string) => new Prisma.Decimal(v);

const TARIFA: TarifaAplicada = {
  modalidad: 'POR_HORA',
  minutosBloque: 15,
  minutosTolerancia: 5,
  minutosMinimo: 30,
  redondeo: 0.5,
  cruceFranja: 'PRORRATEO',
  zonaHoraria: 'America/La_Paz',
  franjas: [
    { nombre: 'Día', diasSemana: [1, 2, 3, 4, 5, 6, 7], horaInicio: '00:00', horaFin: '00:00', precioHora: 20 },
  ],
};

const METODOS = [
  { id: EFECTIVO_ID, codigo: 'EFECTIVO', nombre: 'Efectivo', afecta_efectivo: true, requiere_referencia: false },
  { id: QR_ID, codigo: 'QR', nombre: 'QR', afecta_efectivo: false, requiere_referencia: true },
  { id: FIADO_ID, codigo: 'FIADO', nombre: 'Fiado', afecta_efectivo: false, requiere_referencia: false },
];

type Fila = Record<string, any>;

/** Base en memoria: lo mínimo para ejercitar las reglas, con reversión y clave única como PostgreSQL. */
function crearBase() {
  const tarifaDb = {
    id: 'tarifa-1',
    estado: 'ACTIVO',
    modalidad: 'POR_HORA',
    minutos_bloque: 15,
    minutos_tolerancia: 5,
    minutos_minimo: 30,
    redondeo: dec('0.50'),
    precio_paquete: null,
    minutos_paquete: null,
    franjas: [
      {
        nombre: 'Día',
        dias_semana: [1, 2, 3, 4, 5, 6, 7],
        hora_inicio: new Date('1970-01-01T00:00:00Z'),
        hora_fin: new Date('1970-01-01T00:00:00Z'),
        precio_hora: dec(20),
      },
    ],
  };
  return {
    turno: { id: 'turno-1', jornada_id: 'jornada-1' } as { id: string; jornada_id: string } | null,
    mesas: [
      { id: MESA_ID, codigo: '3', nombre: 'Pool 3', estado_fisico: 'ACTIVA', cobra_tiempo: true, tarifa: tarifaDb },
      { id: BARRA_ID, codigo: 'M1', nombre: 'Consumo 1', estado_fisico: 'ACTIVA', cobra_tiempo: false, tarifa: null },
    ] as Fila[],
    productos: [
      { id: CERVEZA_ID, nombre: 'Paceña 620 ml', precio_venta: dec(18), costo_promedio: dec('12.75'), controla_stock: true, stock_actual: dec(3) },
    ] as Fila[],
    cuentas: [] as Fila[],
    sesiones: [] as Fila[],
    pausas: [] as Fila[],
    items: [] as Fila[],
    pagos: [] as Fila[],
    movimientos: [] as Fila[],
    claves: [] as Fila[],
    correlativo: 0,
  };
}

type Base = ReturnType<typeof crearBase>;
const TABLAS = ['mesas', 'productos', 'cuentas', 'sesiones', 'pausas', 'items', 'pagos', 'movimientos', 'claves'] as const;

function filaCuenta(base: Base, cuentaId: string): CuentaFila | null {
  const cuenta = base.cuentas.find((c) => c.id === cuentaId);
  if (!cuenta) return null;
  const mesa = base.mesas.find((m) => m.id === cuenta.mesa_id);
  return {
    ...cuenta,
    sucursal: { zona_horaria: 'America/La_Paz' },
    mesa: mesa ? { id: mesa.id, codigo: mesa.codigo, nombre: mesa.nombre } : null,
    sesiones_mesa: base.sesiones
      .filter((s) => s.cuenta_id === cuentaId)
      .map((s) => ({ ...s, pausas: base.pausas.filter((p) => p.sesion_id === s.id).map((p) => ({ ...p })) })),
    items: base.items.filter((i) => i.cuenta_id === cuentaId && i.estado === 'ACTIVO').map((i) => ({ ...i })),
    pagos: base.pagos
      .filter((p) => p.cuenta_id === cuentaId)
      .map((p) => {
        const metodo = METODOS.find((m) => m.id === p.metodo_pago_id)!;
        return { ...p, metodo_pago: { codigo: metodo.codigo, nombre: metodo.nombre } };
      }),
  } as unknown as CuentaFila;
}

function operaciones(base: Base): OperacionesCuenta {
  let serie = 0;
  const id = (tipo: string) => `${tipo}-${Date.now()}-${(serie += 1)}-${Math.random()}`;
  const cambiar = (filas: Fila[], filaId: string, datos: object) => Object.assign(filas.find((f) => f.id === filaId)!, datos);
  const activa = (s: Fila) => s.estado === 'EN_JUEGO' || s.estado === 'PAUSADA';

  const op = {
    bloquearMesa: async (mesaId: string) => {
      const m = base.mesas.find((x) => x.id === mesaId);
      return m
        ? { id: m.id, nombre: m.nombre, estado_fisico: m.estado_fisico, tipo_mesa: { cobra_tiempo: m.cobra_tiempo }, sucursal: { zona_horaria: 'America/La_Paz' }, tarifa: m.tarifa }
        : null;
    },
    ocupacionMesa: async (mesaId: string) => ({
      cuentaAbierta: base.cuentas.some((c) => c.mesa_id === mesaId && c.estado === 'ABIERTA'),
      partidaEnCurso: base.sesiones.some((s) => s.mesa_id === mesaId && activa(s)),
    }),
    hayJornadaAbierta: async () => true,
    turnoAbierto: async () => base.turno,
    siguienteNumeroCuenta: async () => (base.correlativo += 1),
    crearCuenta: async (d: Fila) => {
      const cuenta = { ...d, id: id('cuenta'), estado: 'ABIERTA', cerrada_en: null, subtotal: dec(0), descuento_total: dec(0), total: dec(0), total_pagado: dec(0), saldo: dec(0) };
      base.cuentas.push(cuenta);
      return { id: cuenta.id, numero: d.numero };
    },
    crearSesion: async (d: Fila) => {
      const sesion = { minutos_contratados: null, jugadores: null, minutos_jugados: null, minutos_cobrados: null, monto_tiempo: null, ...d, id: id('sesion') };
      base.sesiones.push(sesion);
      return { id: sesion.id };
    },
    bloquearCuenta: async (cuentaId: string) => filaCuenta(base, cuentaId),
    leerCuenta: async (cuentaId: string) => filaCuenta(base, cuentaId),
    actualizarCuenta: async (cuentaId: string, d: Fila) => {
      const datos = { ...d };
      for (const campo of ['subtotal', 'total', 'total_pagado', 'saldo']) {
        if (datos[campo] !== undefined) datos[campo] = dec(datos[campo]);
      }
      cambiar(base.cuentas, cuentaId, datos);
    },
    buscarProducto: async (productoId: string) => {
      const p = base.productos.find((x) => x.id === productoId);
      return p ? { tipo: 'SIMPLE', componentes: [], ...p } : null;
    },
    descontarStock: async (productoId: string, cantidad: Prisma.Decimal) => {
      const p = base.productos.find((x) => x.id === productoId)!;
      if (p.stock_actual.lt(cantidad)) return null;
      p.stock_actual = p.stock_actual.minus(cantidad);
      return p.stock_actual;
    },
    devolverStock: async (productoId: string, cantidad: Prisma.Decimal) => {
      const p = base.productos.find((x) => x.id === productoId)!;
      p.stock_actual = p.stock_actual.plus(cantidad);
      return p.stock_actual;
    },
    crearItem: async (d: Fila) => {
      const item = { producto_id: null, sesion_mesa_id: null, ...d, id: id('item'), estado: 'ACTIVO', cantidad: dec(d.cantidad) };
      base.items.push(item);
      return { id: item.id };
    },
    anularItem: async (itemId: string, d: Fila) => {
      const item = base.items.find((i) => i.id === itemId && i.estado === 'ACTIVO');
      if (!item) return false;
      Object.assign(item, { estado: 'ANULADO', motivo_anulacion: d.motivo });
      return true;
    },
    salidasDeItem: async (itemId: string) =>
      base.movimientos
        .filter((m) => m.tipo === 'VENTA' && m.referencia_id === itemId)
        .map((m) => ({ producto_id: m.producto_id, cantidad: m.cantidad, costo_unitario: m.costo_unitario })),
    crearMovimientoInventario: async (d: Fila) => void base.movimientos.push({ ...d, id: id('mov') }),
    buscarSesion: async (sesionId: string) => {
      const s = base.sesiones.find((x) => x.id === sesionId);
      return s ? { id: s.id, mesa_id: s.mesa_id, estado: s.estado } : null;
    },
    cambiarEstadoSesion: async (sesionId: string, desde: string, hacia: string) => {
      const s = base.sesiones.find((x) => x.id === sesionId && x.estado === desde);
      if (!s) return false;
      s.estado = hacia;
      return true;
    },
    crearPausa: async (sesionId: string, _usuario: string, ahora: Date) =>
      void base.pausas.push({ id: id('pausa'), sesion_id: sesionId, inicia_en: ahora, termina_en: null }),
    cerrarPausas: async (sesionId: string, ahora: Date) => {
      for (const p of base.pausas) if (p.sesion_id === sesionId && !p.termina_en) p.termina_en = ahora;
    },
    actualizarSesion: async (sesionId: string, d: Fila) => cambiar(base.sesiones, sesionId, d) && undefined,
    metodosPago: async (_org: string, ids: string[]) => METODOS.filter((m) => ids.includes(m.id)),
    crearPago: async (d: Fila) => void base.pagos.push({ ...d, id: id('pago') }),
    reservarClave: async (d: Fila) => {
      if (base.claves.some((c) => c.clave === d.clave)) throw Object.assign(new Error('duplicado'), { code: 'P2002' });
      base.claves.push({ ...d, respuesta: null });
    },
    guardarRespuestaClave: async (clave: string, respuesta: unknown) => {
      base.claves.find((c) => c.clave === clave)!.respuesta = respuesta;
    },
  };
  return op as unknown as OperacionesCuenta;
}

function crearEntorno() {
  const base = crearBase();
  // Las transacciones van una tras otra (como con la fila bloqueada) y se revierten enteras si fallan
  let cola: Promise<unknown> = Promise.resolve();
  const modelo = {
    buscarPorId: async (_s: string, cuentaId: string) => filaCuenta(base, cuentaId),
    buscarClave: async (_s: string, clave: string) => base.claves.find((c) => c.clave === clave) ?? null,
    transaccion<T>(_sucursal: string, fn: (op: OperacionesCuenta) => Promise<T>): Promise<T> {
      const turno = cola.then(async () => {
        const copia = Object.fromEntries(TABLAS.map((t) => [t, base[t].map((f) => ({ ...f }))]));
        const correlativo = base.correlativo;
        try {
          return await fn(operaciones(base));
        } catch (error) {
          Object.assign(base, copia, { correlativo });
          throw error;
        }
      });
      cola = turno.catch(() => undefined);
      return turno;
    },
  } as unknown as CuentasModel;

  const bitacora = { registrar: vi.fn() };
  const tiempoReal = { emitir: vi.fn() };
  const args = [modelo, bitacora as unknown as BitacoraService, tiempoReal as unknown as EventosGateway] as const;
  return {
    base,
    bitacora,
    tiempoReal,
    sesiones: new SesionesMesaService(...args),
    cuentas: new CuentasService(...args),
    cobros: new CobrosService(...args),
  };
}

const enEfectivo = (montoRecibido: number) => ({ pagos: [{ metodoPagoId: EFECTIVO_ID, montoRecibido }] });

async function mesaConCerveza() {
  const entorno = crearEntorno();
  const abierta = await entorno.sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE', jugadores: 2 }, INICIO);
  await entorno.cuentas.agregarItem(CTX, abierta.cuentaId, { productoId: CERVEZA_ID, cantidad: 1 }, luego(5));
  return { ...entorno, ...abierta };
}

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
    ['sin pagos', { pagos: [] }],
  ])('con pagos insuficientes (%s) da 400 y no cambia nada', async (_caso, datos) => {
    const { cobros, base, cuentaId } = await mesaConCerveza();

    await expect(cobros.cobrar(CTX, cuentaId, datos, 'clave-0006', AL_COBRAR)).rejects.toMatchObject({
      codigo: 'PAGO_INSUFICIENTE',
      estadoHttp: HttpStatus.BAD_REQUEST,
    });
    expect(base.pagos).toHaveLength(0);
    expect(base.claves).toHaveLength(0);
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

  it('rechaza fiado y un QR sin referencia', async () => {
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
