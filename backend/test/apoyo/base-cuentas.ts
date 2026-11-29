/**
 * Base de datos en memoria para las pruebas del flujo de mesa y cobro: lo mínimo para ejercitar las
 * reglas, con reversión de transacciones y clave única como PostgreSQL.
 */
import type { TarifaAplicada } from '@taco/shared';
import { vi } from 'vitest';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { CuentaFila, CuentasModel, OperacionesCuenta } from '../../src/models/cuentas.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { CobrosService } from '../../src/services/cobros.service.js';
import { CuentasService } from '../../src/services/cuentas.service.js';
import { PagosService } from '../../src/services/pagos.service.js';
import { SesionesMesaService } from '../../src/services/sesiones-mesa.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

export const SUC_ID = '01950000-0000-7000-8000-000000000010';
export const MESA_ID = '01950000-0000-7000-8000-000000000600';
export const BARRA_ID = '01950000-0000-7000-8000-000000000601';
export const OTRA_MESA_ID = '01950000-0000-7000-8000-000000000602';
export const CERVEZA_ID = '01950000-0000-7000-8000-000000000800';
export const EFECTIVO_ID = '01950000-0000-7000-8000-000000000900';
export const QR_ID = '01950000-0000-7000-8000-000000000901';
export const FIADO_ID = '01950000-0000-7000-8000-000000000902';
export const CLIENTE_ID = '01950000-0000-7000-8000-000000000950';

export const CTX: ContextoSolicitud = {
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
export const INICIO = new Date('2026-11-28T18:00:00.000Z');
export const luego = (minutos: number) => new Date(INICIO.getTime() + minutos * 60_000);
export const dec = (v: number | string) => new Prisma.Decimal(v);

export const TARIFA: TarifaAplicada = {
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

export const METODOS = [
  { id: EFECTIVO_ID, codigo: 'EFECTIVO', nombre: 'Efectivo', afecta_efectivo: true, requiere_referencia: false },
  { id: QR_ID, codigo: 'QR', nombre: 'QR', afecta_efectivo: false, requiere_referencia: true },
  { id: FIADO_ID, codigo: 'FIADO', nombre: 'Fiado', afecta_efectivo: false, requiere_referencia: false },
];

export type Fila = Record<string, any>;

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
      { id: OTRA_MESA_ID, codigo: '4', nombre: 'Pool 4', estado_fisico: 'ACTIVA', cobra_tiempo: true, tarifa: tarifaDb },
    ] as Fila[],
    productos: [
      { id: CERVEZA_ID, nombre: 'Paceña 620 ml', precio_venta: dec(18), costo_promedio: dec('12.75'), controla_stock: true, stock_actual: dec(3) },
    ] as Fila[],
    clientes: [
      { id: CLIENTE_ID, nombre: 'Rolando M.', limite_credito: dec(50), numero_documento: null, complemento: null, razon_social: null },
    ] as Fila[],
    cuentas: [] as Fila[],
    sesiones: [] as Fila[],
    pausas: [] as Fila[],
    items: [] as Fila[],
    descuentos: [] as Fila[],
    pagos: [] as Fila[],
    movimientos: [] as Fila[],
    traspasos: [] as Fila[],
    comprobantes: [] as Fila[],
    claves: [] as Fila[],
    reservas: [] as Fila[],
    correlativo: 0,
    correlativoTicket: 0,
  };
}

export type Base = ReturnType<typeof crearBase>;
const TABLAS = [
  'mesas', 'productos', 'clientes', 'cuentas', 'sesiones', 'pausas', 'items', 'descuentos', 'pagos',
  'movimientos', 'traspasos', 'comprobantes', 'claves', 'reservas',
] as const;

function filaCuenta(base: Base, cuentaId: string): CuentaFila | null {
  const cuenta = base.cuentas.find((c) => c.id === cuentaId);
  if (!cuenta) return null;
  const mesa = base.mesas.find((m) => m.id === cuenta.mesa_id);
  const cliente = base.clientes.find((c) => c.id === cuenta.cliente_id);
  const origen = cuenta.cuenta_origen_id
    ? base.cuentas.find((c) => c.id === cuenta.cuenta_origen_id)
    : null;
  return {
    ...cuenta,
    cuenta_origen: origen ? { numero: origen.numero } : null,
    cliente: cliente ? { id: cliente.id, nombre: cliente.nombre } : null,
    sucursal: { zona_horaria: 'America/La_Paz' },
    mesa: mesa ? { id: mesa.id, codigo: mesa.codigo, nombre: mesa.nombre } : null,
    sesiones_mesa: base.sesiones
      .filter((s) => s.cuenta_id === cuentaId)
      .map((s) => ({
        termina_en: null,
        ...s,
        mesa: { nombre: base.mesas.find((m) => m.id === s.mesa_id)!.nombre },
        pausas: base.pausas.filter((p) => p.sesion_id === s.id).map((p) => ({ ...p })),
      })),
    items: base.items.filter((i) => i.cuenta_id === cuentaId && i.estado === 'ACTIVO').map((i) => ({ ...i })),
    descuentos: base.descuentos.filter((d) => d.cuenta_id === cuentaId).map((d) => ({ ...d })),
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
      const cuenta = { cliente_id: null, ...d, id: id('cuenta'), estado: 'ABIERTA', cerrada_en: null, subtotal: dec(0), descuento_total: dec(0), total: dec(0), total_pagado: dec(0), saldo: dec(0) };
      base.cuentas.push(cuenta);
      return { id: cuenta.id, numero: d.numero };
    },
    crearSesion: async (d: Fila) => {
      const sesion = { minutos_contratados: null, jugadores: null, minutos_jugados: null, minutos_cobrados: null, monto_tiempo: null, ...d, id: id('sesion') };
      base.sesiones.push(sesion);
      return { id: sesion.id };
    },
    buscarReservaParaAbrir: async (mesaId: string, reservaId: string | null | undefined, ahora: Date) => {
      if (reservaId) {
        const r = base.reservas.find((x) => x.id === reservaId && x.mesa_id === mesaId);
        return r ? { id: r.id, cliente_id: r.cliente_id ?? null, personas: r.personas ?? null, estado: r.estado } : null;
      }
      const hasta = new Date(ahora.getTime() + 60 * 60_000);
      const r = base.reservas
        .filter(
          (x) =>
            x.mesa_id === mesaId &&
            (x.estado === 'PENDIENTE' || x.estado === 'CONFIRMADA') &&
            x.inicia_en <= hasta &&
            x.termina_en > ahora,
        )
        .sort((a, b) => a.inicia_en.getTime() - b.inicia_en.getTime())[0];
      return r ? { id: r.id, cliente_id: r.cliente_id ?? null, personas: r.personas ?? null, estado: r.estado } : null;
    },
    marcarReservaCumplida: async (reservaId: string) => {
      const r = base.reservas.find(
        (x) => x.id === reservaId && (x.estado === 'PENDIENTE' || x.estado === 'CONFIRMADA'),
      );
      if (!r) return false;
      r.estado = 'CUMPLIDA';
      return true;
    },
    bloquearCuenta: async (cuentaId: string) => filaCuenta(base, cuentaId),
    leerCuenta: async (cuentaId: string) => filaCuenta(base, cuentaId),
    actualizarCuenta: async (cuentaId: string, d: Fila) => {
      const datos = { ...d };
      for (const campo of ['subtotal', 'descuento_total', 'total', 'total_pagado', 'saldo']) {
        if (datos[campo] !== undefined) datos[campo] = dec(datos[campo]);
      }
      cambiar(base.cuentas, cuentaId, datos);
    },
    buscarProducto: async (productoId: string) => {
      const p = base.productos.find((x) => x.id === productoId);
      return p ? { ...p } : null;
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
      const item = {
        producto_id: null,
        sesion_mesa_id: null,
        costo_unitario: dec(0),
        agregado_por_id: CTX.usuarioId,
        descuento: dec(0),
        ...d,
        id: id('item'),
        estado: 'ACTIVO',
        cantidad: dec(d.cantidad),
      };
      base.items.push(item);
      return { id: item.id };
    },
    moverItemACuenta: async (itemId: string, cuentaId: string) => {
      const item = base.items.find((i) => i.id === itemId && i.estado === 'ACTIVO');
      if (!item) return false;
      item.cuenta_id = cuentaId;
      return true;
    },
    actualizarItem: async (itemId: string, datos: Fila) => {
      const item = base.items.find((i) => i.id === itemId && i.estado === 'ACTIVO');
      if (!item) return false;
      Object.assign(item, { cantidad: dec(datos.cantidad), subtotal: dec(datos.subtotal) });
      return true;
    },
    anularItem: async (itemId: string, d: Fila) => {
      const item = base.items.find((i) => i.id === itemId && i.estado === 'ACTIVO');
      if (!item) return false;
      Object.assign(item, { estado: 'ANULADO', motivo_anulacion: d.motivo });
      return true;
    },
    salidasDeItem: async (itemId: string) =>
      base.movimientos.filter((m) => m.tipo === 'VENTA' && m.referencia_id === itemId) as any[],
    crearMovimientoInventario: async (d: Fila) => void base.movimientos.push({ ...d, id: id('mov') }),
    crearDescuento: async (d: Fila) => void base.descuentos.push({ ...d, id: id('descuento') }),
    descontarItem: async (itemId: string, monto: Prisma.Decimal) => {
      const item = base.items.find((i) => i.id === itemId)!;
      item.descuento = item.descuento.plus(monto);
    },
    bloquearCliente: async (clienteId: string) => {
      const c = base.clientes.find((x) => x.id === clienteId);
      return c ? { ...c } : null;
    },
    deudaCliente: async (clienteId: string) =>
      base.cuentas
        .filter((c) => c.cliente_id === clienteId && c.estado === 'CREDITO')
        .reduce((suma, c) => suma.plus(c.saldo), dec(0)),
    buscarSesion: async (sesionId: string) => {
      const s = base.sesiones.find((x) => x.id === sesionId);
      return s
        ? {
            id: s.id,
            cuenta_id: s.cuenta_id,
            mesa_id: s.mesa_id,
            estado: s.estado,
            modalidad: s.modalidad,
            minutos_contratados: s.minutos_contratados,
          }
        : null;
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
    actualizarSesion: async (sesionId: string, d: Fila) => void cambiar(base.sesiones, sesionId, d),
    crearTraspaso: async (d: Fila) => void base.traspasos.push({ ...d, id: id('traspaso') }),
    metodosPago: async (_org: string, ids: string[]) => METODOS.filter((m) => ids.includes(m.id)),
    crearPago: async (d: Fila) => void base.pagos.push({ ...d, id: id('pago') }),
    buscarPago: async (pagoId: string) => {
      const p = base.pagos.find((x) => x.id === pagoId);
      if (!p) return null;
      const metodo = METODOS.find((m) => m.id === p.metodo_pago_id)!;
      return { id: p.id, cuenta_id: p.cuenta_id, monto: p.monto, estado: p.estado, metodo_pago: { nombre: metodo.nombre } };
    },
    resolverPago: async (pagoId: string, d: Fila) => {
      const p = base.pagos.find((x) => x.id === pagoId && x.estado === 'PENDIENTE');
      if (!p) return false;
      Object.assign(p, d);
      return true;
    },
    emisorTicket: async () => ({
      negocio: 'BILLAR EL JUNTE',
      sucursal: 'Sucursal Centro',
      direccion: null,
      telefono: null,
      nit: null,
      encabezado: null,
      pie: null,
      zonaHoraria: 'America/La_Paz',
      cajero: 'Mariela Rojas',
    }),
    siguienteNumeroTicket: async () => (base.correlativoTicket += 1),
    crearComprobante: async (d: Fila) =>
      void base.comprobantes.push({ ...d, id: id('comprobante'), estado: 'EMITIDO', veces_impreso: 0 }),
    anularComprobantes: async (cuentaId: string) => {
      for (const c of base.comprobantes) if (c.cuenta_id === cuentaId && c.estado === 'EMITIDO') c.estado = 'ANULADO';
    },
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

export function crearEntorno() {
  const base = crearBase();
  // Las transacciones van una tras otra (como con la fila bloqueada) y se revierten enteras si fallan
  let cola: Promise<unknown> = Promise.resolve();
  const modelo = {
    buscarPorId: async (_s: string, cuentaId: string) => filaCuenta(base, cuentaId),
    buscarClave: async (_s: string, clave: string) => base.claves.find((c) => c.clave === clave) ?? null,
    transaccion<T>(_sucursal: string, fn: (op: OperacionesCuenta) => Promise<T>): Promise<T> {
      const turno = cola.then(async () => {
        const copia = Object.fromEntries(TABLAS.map((t) => [t, base[t].map((f) => ({ ...f }))]));
        const { correlativo, correlativoTicket } = base;
        try {
          return await fn(operaciones(base));
        } catch (error) {
          Object.assign(base, copia, { correlativo, correlativoTicket });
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
    pagos: new PagosService(...args),
  };
}

export const enEfectivo = (montoRecibido: number) => ({ pagos: [{ metodoPagoId: EFECTIVO_ID, montoRecibido }] });

/** Pool 3 abierta a las 14:00 con una cerveza: a los 60 min son Bs 20 de tiempo + Bs 18 = Bs 38. */
export async function mesaConCerveza() {
  const entorno = crearEntorno();
  const abierta = await entorno.sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE', jugadores: 2 }, INICIO);
  await entorno.cuentas.agregarItem(CTX, abierta.cuentaId, { productoId: CERVEZA_ID, cantidad: 1 }, luego(5));
  return { ...entorno, ...abierta };
}
