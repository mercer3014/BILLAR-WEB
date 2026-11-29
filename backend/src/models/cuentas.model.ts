import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma, type EstadoReserva, type EstadoSesionMesa, type ModalidadTiempo } from '../generated/prisma/client.js';

const seleccionCuenta = {
  id: true,
  numero: true,
  estado: true,
  origen: true,
  mesa_id: true,
  turno_id: true,
  jornada_id: true,
  cuenta_origen_id: true,
  cuenta_origen: { select: { numero: true } },
  abierta_en: true,
  cerrada_en: true,
  subtotal: true,
  descuento_total: true,
  total: true,
  total_pagado: true,
  saldo: true,
  cliente: { select: { id: true, nombre: true } },
  sucursal: { select: { zona_horaria: true } },
  mesa: { select: { id: true, codigo: true, nombre: true } },
  sesiones_mesa: {
    select: {
      id: true,
      mesa_id: true,
      mesa: { select: { nombre: true } },
      estado: true,
      modalidad: true,
      minutos_contratados: true,
      jugadores: true,
      inicia_en: true,
      termina_en: true,
      tarifa_aplicada: true,
      minutos_jugados: true,
      minutos_cobrados: true,
      monto_tiempo: true,
      pausas: { select: { inicia_en: true, termina_en: true }, orderBy: { inicia_en: 'asc' } },
    },
    orderBy: { inicia_en: 'asc' },
  },
  items: {
    where: { estado: 'ACTIVO' },
    select: {
      id: true,
      tipo: true,
      producto_id: true,
      sesion_mesa_id: true,
      descripcion: true,
      cantidad: true,
      precio_unitario: true,
      costo_unitario: true,
      descuento: true,
      subtotal: true,
      agregado_por_id: true,
      agregado_en: true,
    },
    orderBy: { agregado_en: 'asc' },
  },
  descuentos: {
    select: { id: true, item_id: true, tipo: true, valor: true, monto: true, motivo: true, fecha: true },
    orderBy: { fecha: 'asc' },
  },
  pagos: {
    select: {
      id: true,
      monto: true,
      monto_recibido: true,
      cambio: true,
      estado: true,
      referencia: true,
      fecha: true,
      metodo_pago: { select: { codigo: true, nombre: true } },
    },
    orderBy: { fecha: 'asc' },
  },
} satisfies Prisma.CuentaSelect;

const seleccionMesaParaAbrir = {
  id: true,
  nombre: true,
  estado_fisico: true,
  tipo_mesa: { select: { cobra_tiempo: true } },
  sucursal: { select: { zona_horaria: true } },
  tarifa: {
    select: {
      id: true,
      estado: true,
      modalidad: true,
      minutos_bloque: true,
      minutos_tolerancia: true,
      minutos_minimo: true,
      redondeo: true,
      precio_paquete: true,
      minutos_paquete: true,
      franjas: {
        select: { nombre: true, dias_semana: true, hora_inicio: true, hora_fin: true, precio_hora: true },
        orderBy: [{ hora_inicio: 'asc' }, { nombre: 'asc' }],
      },
    },
  },
} satisfies Prisma.MesaSelect;

const seleccionProductoVenta = {
  id: true,
  nombre: true,
  tipo: true,
  precio_venta: true,
  costo_promedio: true,
  controla_stock: true,
  stock_actual: true,
  componentes: {
    select: {
      cantidad: true,
      componente: {
        select: {
          id: true,
          nombre: true,
          tipo: true,
          costo_promedio: true,
          controla_stock: true,
          stock_actual: true,
        },
      },
    },
  },
} satisfies Prisma.ProductoSelect;

const seleccionClienteFiado = {
  id: true,
  nombre: true,
  limite_credito: true,
  numero_documento: true,
  complemento: true,
  razon_social: true,
} satisfies Prisma.ClienteSelect;

const nombrePersona = { select: { persona: { select: { nombres: true, apellidos: true } } } } satisfies Prisma.UsuarioDefaultArgs;

const seleccionPagoPendiente = {
  id: true,
  cuenta_id: true,
  monto: true,
  referencia: true,
  fecha: true,
  metodo_pago: { select: { nombre: true } },
  cuenta: { select: { numero: true, mesa: { select: { nombre: true } } } },
  turno: { select: { numero: true } },
  registrado_por: nombrePersona,
} satisfies Prisma.PagoSelect;

const seleccionPorCobrar = {
  id: true,
  numero: true,
  saldo: true,
  abierta_en: true,
  observacion: true,
  sesiones_mesa: { select: { mesa: { select: { nombre: true } } }, orderBy: { inicia_en: 'desc' }, take: 1 },
} satisfies Prisma.CuentaSelect;

export type CuentaFila = Prisma.CuentaGetPayload<{ select: typeof seleccionCuenta }>;
export type MesaParaAbrirFila = Prisma.MesaGetPayload<{ select: typeof seleccionMesaParaAbrir }>;
export type ProductoVentaFila = Prisma.ProductoGetPayload<{ select: typeof seleccionProductoVenta }>;
export type ClienteFiadoFila = Prisma.ClienteGetPayload<{ select: typeof seleccionClienteFiado }>;
export type PagoPendienteFila = Prisma.PagoGetPayload<{ select: typeof seleccionPagoPendiente }>;
export type PorCobrarFila = Prisma.CuentaGetPayload<{ select: typeof seleccionPorCobrar }>;

export interface SesionResumen {
  id: string;
  cuenta_id: string;
  mesa_id: string;
  estado: EstadoSesionMesa;
  modalidad: ModalidadTiempo;
  minutos_contratados: number | null;
}

export interface MetodoPagoFila {
  id: string;
  codigo: string;
  nombre: string;
  afecta_efectivo: boolean;
  requiere_referencia: boolean;
}

export interface PagoResumen {
  id: string;
  cuenta_id: string;
  monto: Prisma.Decimal;
  estado: string;
  metodo_pago: { nombre: string };
}

/** Datos del local y de quien cobra que se imprimen en el ticket. */
export interface EmisorTicket {
  negocio: string;
  sucursal: string;
  direccion: string | null;
  telefono: string | null;
  nit: string | null;
  encabezado: string | null;
  pie: string | null;
  zonaHoraria: string;
  cajero: string;
}

export interface ReservaParaAbrirFila {
  id: string;
  cliente_id: string | null;
  personas: number | null;
  estado: EstadoReserva;
}

/** Los datos nuevos llegan sin `sucursal_id`: lo pone siempre la transacción. */
type SinSucursal<T> = Omit<T, 'sucursal_id'>;

/**
 * Lecturas y escrituras dentro de una transacción, atadas a una sucursal.
 * Los métodos `bloquear*` dejan la fila tomada (`FOR UPDATE`) hasta que la transacción termina.
 */
export interface OperacionesCuenta {
  bloquearMesa(mesaId: string): Promise<MesaParaAbrirFila | null>;
  ocupacionMesa(mesaId: string): Promise<{ cuentaAbierta: boolean; partidaEnCurso: boolean }>;
  hayJornadaAbierta(): Promise<boolean>;
  /** Turno abierto de una jornada abierta; primero el del propio cajero. Impide que se cierre mientras tanto. */
  turnoAbierto(usuarioId: string): Promise<{ id: string; jornada_id: string } | null>;
  siguienteNumeroCuenta(): Promise<number>;
  crearCuenta(datos: SinSucursal<Prisma.CuentaUncheckedCreateInput>): Promise<{ id: string; numero: number }>;
  crearSesion(datos: SinSucursal<Prisma.SesionMesaUncheckedCreateInput>): Promise<{ id: string }>;
  /** Busca la reserva indicada (o la vigente en ventana de 60 min) para enlazarla al abrir la mesa. */
  buscarReservaParaAbrir(
    mesaId: string,
    reservaId: string | null | undefined,
    ahora: Date,
  ): Promise<ReservaParaAbrirFila | null>;
  /** Marca la reserva como CUMPLIDA solo si seguía PENDIENTE o CONFIRMADA. */
  marcarReservaCumplida(reservaId: string): Promise<boolean>;

  /** Bloquea la cuenta y sus partidas */
  bloquearCuenta(cuentaId: string): Promise<CuentaFila | null>;
  leerCuenta(cuentaId: string): Promise<CuentaFila | null>;
  actualizarCuenta(cuentaId: string, datos: Prisma.CuentaUncheckedUpdateManyInput): Promise<void>;

  buscarProducto(productoId: string): Promise<ProductoVentaFila | null>;
  /** Descuenta solo si alcanza. Devuelve el saldo que queda o null. */
  descontarStock(productoId: string, cantidad: Prisma.Decimal): Promise<Prisma.Decimal | null>;
  devolverStock(productoId: string, cantidad: Prisma.Decimal): Promise<Prisma.Decimal>;
  crearItem(datos: SinSucursal<Prisma.ItemCuentaUncheckedCreateInput>): Promise<{ id: string }>;
  /** Cambia la cuenta del ítem (división total de línea). */
  moverItemACuenta(itemId: string, cuentaId: string): Promise<boolean>;
  /** Ajusta cantidad y subtotal de un ítem activo. */
  actualizarItem(itemId: string, datos: { cantidad: Prisma.Decimal; subtotal: Prisma.Decimal }): Promise<boolean>;
  /** Devuelve false si el ítem ya no estaba activo. */
  anularItem(itemId: string, datos: { usuarioId: string; fecha: Date; motivo: string }): Promise<boolean>;
  /** Salidas de inventario que generó un ítem (una por componente, si es combo o preparado). */
  salidasDeItem(
    itemId: string,
  ): Promise<{ producto_id: string; cantidad: Prisma.Decimal; costo_unitario: Prisma.Decimal }[]>;
  crearMovimientoInventario(datos: SinSucursal<Prisma.MovimientoInventarioUncheckedCreateInput>): Promise<void>;

  /** `descuento` no tiene sucursal propia: la cuenta ya se bloqueó dentro de la sucursal */
  crearDescuento(datos: Prisma.DescuentoUncheckedCreateInput): Promise<void>;
  /** Suma al descuento acumulado de un ítem activo */
  descontarItem(itemId: string, monto: Prisma.Decimal): Promise<void>;

  /** Bloquea la fila del cliente: dos fiados a la vez no pueden pasar juntos el límite */
  bloquearCliente(clienteId: string): Promise<ClienteFiadoFila | null>;
  /** Suma de los saldos de las cuentas fiadas del cliente */
  deudaCliente(clienteId: string): Promise<Prisma.Decimal>;

  buscarSesion(sesionId: string): Promise<SesionResumen | null>;
  /** Devuelve false si la partida no estaba en el estado `desde`. */
  cambiarEstadoSesion(sesionId: string, desde: EstadoSesionMesa, hacia: EstadoSesionMesa): Promise<boolean>;
  crearPausa(sesionId: string, usuarioId: string, ahora: Date): Promise<void>;
  cerrarPausas(sesionId: string, ahora: Date): Promise<void>;
  actualizarSesion(sesionId: string, datos: Prisma.SesionMesaUncheckedUpdateManyInput): Promise<void>;
  crearTraspaso(datos: Prisma.TraspasoMesaUncheckedCreateInput): Promise<void>;

  metodosPago(organizacionId: string, ids: string[]): Promise<MetodoPagoFila[]>;
  crearPago(datos: SinSucursal<Prisma.PagoUncheckedCreateInput>): Promise<void>;
  buscarPago(pagoId: string): Promise<PagoResumen | null>;
  /** Devuelve false si el pago ya no estaba PENDIENTE. */
  resolverPago(pagoId: string, datos: Prisma.PagoUncheckedUpdateManyInput): Promise<boolean>;

  emisorTicket(usuarioId: string): Promise<EmisorTicket>;
  siguienteNumeroTicket(): Promise<number>;
  crearComprobante(datos: SinSucursal<Prisma.ComprobanteUncheckedCreateInput>): Promise<void>;
  /** El comprobante no se borra: queda ANULADO */
  anularComprobantes(cuentaId: string, ahora: Date): Promise<void>;

  /** Falla con P2002 si la clave ya existe (o la está usando otra transacción, tras esperarla). */
  reservarClave(datos: SinSucursal<Prisma.ClaveIdempotenciaUncheckedCreateInput>): Promise<void>;
  guardarRespuestaClave(clave: string, respuesta: Prisma.InputJsonValue): Promise<void>;
}

/**
 * CAPA MODEL: cuentas, partidas, consumo y cobros. Sin reglas de negocio, sin HTTP.
 * Toda consulta recibe `sucursalId` y filtra por él (aislamiento entre sucursales).
 */
@Injectable()
export class CuentasModel {
  constructor(private readonly db: PrismaService) {}

  buscarPorId(sucursalId: string, id: string): Promise<CuentaFila | null> {
    return this.db.cuenta.findFirst({ where: { id, sucursal_id: sucursalId }, select: seleccionCuenta });
  }

  /** Cuentas abiertas que no están en ninguna mesa (quedaron con saldo al rechazarse un pago). */
  porCobrar(sucursalId: string): Promise<PorCobrarFila[]> {
    return this.db.cuenta.findMany({
      where: { sucursal_id: sucursalId, estado: 'ABIERTA', mesa_id: null },
      select: seleccionPorCobrar,
      orderBy: { numero: 'asc' },
      take: 100,
    });
  }

  pagosPendientes(sucursalId: string): Promise<PagoPendienteFila[]> {
    return this.db.pago.findMany({
      where: { sucursal_id: sucursalId, estado: 'PENDIENTE' },
      select: seleccionPagoPendiente,
      orderBy: { fecha: 'asc' },
      take: 200,
    });
  }

  buscarClave(sucursalId: string, clave: string): Promise<{ hash_solicitud: string; respuesta: Prisma.JsonValue } | null> {
    return this.db.claveIdempotencia.findFirst({
      where: { sucursal_id: sucursalId, clave },
      select: { hash_solicitud: true, respuesta: true },
    });
  }

  /** Todo lo que haga `fn` se confirma junto, o no se confirma nada. */
  transaccion<T>(sucursalId: string, fn: (op: OperacionesCuenta) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesCuenta {
  const leerCuenta = (cuentaId: string) =>
    tx.cuenta.findFirst({ where: { id: cuentaId, sucursal_id: sucursalId }, select: seleccionCuenta });

  const saldoProducto = async (productoId: string) =>
    (await tx.producto.findFirstOrThrow({
      where: { id: productoId, sucursal_id: sucursalId },
      select: { stock_actual: true },
    })).stock_actual;

  const siguienteNumero = async (tipo: 'CUENTA' | 'TICKET') => {
    const fila = await tx.correlativo.upsert({
      where: { sucursal_id_tipo: { sucursal_id: sucursalId, tipo } },
      create: { sucursal_id: sucursalId, tipo, ultimo_numero: 1 },
      update: { ultimo_numero: { increment: 1 } },
      select: { ultimo_numero: true },
    });
    return fila.ultimo_numero;
  };

  return {
    async bloquearMesa(mesaId) {
      await tx.$queryRaw`
        SELECT id FROM mesa WHERE id = ${mesaId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return tx.mesa.findFirst({
        where: { id: mesaId, sucursal_id: sucursalId, eliminado_en: null },
        select: seleccionMesaParaAbrir,
      });
    },

    async ocupacionMesa(mesaId) {
      const cuentas = await tx.cuenta.count({
        where: {
          sucursal_id: sucursalId,
          estado: 'ABIERTA',
          OR: [{ mesa_id: mesaId }, { sesiones_mesa: { some: { mesa_id: mesaId, estado: { in: ['EN_JUEGO', 'PAUSADA'] } } } }],
        },
      });
      const partidas = await tx.sesionMesa.count({
        where: { sucursal_id: sucursalId, mesa_id: mesaId, estado: { in: ['EN_JUEGO', 'PAUSADA'] } },
      });
      return { cuentaAbierta: cuentas > 0, partidaEnCurso: partidas > 0 };
    },

    async hayJornadaAbierta() {
      const n = await tx.jornada.count({ where: { sucursal_id: sucursalId, estado: { in: ['ABIERTA', 'REABIERTA'] } } });
      return n > 0;
    },

    async turnoAbierto(usuarioId) {
      const buscar = (cajeroId?: string) =>
        tx.turnoCaja.findFirst({
          where: {
            sucursal_id: sucursalId,
            estado: 'ABIERTO',
            jornada: { estado: { in: ['ABIERTA', 'REABIERTA'] } },
            ...(cajeroId ? { cajero_id: cajeroId } : {}),
          },
          select: { id: true, jornada_id: true },
          orderBy: { abierto_en: 'desc' },
        });
      const turno = (await buscar(usuarioId)) ?? (await buscar());
      if (!turno) return null;
      const bloqueado = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM turno_caja
        WHERE id = ${turno.id}::uuid AND sucursal_id = ${sucursalId}::uuid AND estado = 'ABIERTO'
        FOR SHARE
      `;
      return bloqueado.length > 0 ? turno : null;
    },

    siguienteNumeroCuenta: () => siguienteNumero('CUENTA'),

    crearCuenta(datos) {
      return tx.cuenta.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true, numero: true } });
    },

    crearSesion(datos) {
      return tx.sesionMesa.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true } });
    },

    async buscarReservaParaAbrir(mesaId, reservaId, ahora) {
      if (reservaId) {
        await tx.$queryRaw`
          SELECT id FROM reserva
          WHERE id = ${reservaId}::uuid AND sucursal_id = ${sucursalId}::uuid AND mesa_id = ${mesaId}::uuid
          FOR UPDATE
        `;
        return tx.reserva.findFirst({
          where: { id: reservaId, sucursal_id: sucursalId, mesa_id: mesaId },
          select: { id: true, cliente_id: true, personas: true, estado: true },
        });
      }
      const hastaVentana = new Date(ahora.getTime() + 60 * 60_000);
      const candidata = await tx.reserva.findFirst({
        where: {
          sucursal_id: sucursalId,
          mesa_id: mesaId,
          estado: { in: ['PENDIENTE', 'CONFIRMADA'] },
          inicia_en: { lte: hastaVentana },
          termina_en: { gt: ahora },
        },
        select: { id: true, cliente_id: true, personas: true, estado: true },
        orderBy: { inicia_en: 'asc' },
      });
      if (!candidata) return null;
      await tx.$queryRaw`
        SELECT id FROM reserva WHERE id = ${candidata.id}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return tx.reserva.findFirst({
        where: { id: candidata.id, sucursal_id: sucursalId },
        select: { id: true, cliente_id: true, personas: true, estado: true },
      });
    },

    async marcarReservaCumplida(reservaId) {
      const r = await tx.reserva.updateMany({
        where: { id: reservaId, sucursal_id: sucursalId, estado: { in: ['PENDIENTE', 'CONFIRMADA'] } },
        data: { estado: 'CUMPLIDA' },
      });
      return r.count > 0;
    },

    async bloquearCuenta(cuentaId) {
      await tx.$queryRaw`
        SELECT id FROM cuenta WHERE id = ${cuentaId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT id FROM sesion_mesa WHERE cuenta_id = ${cuentaId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return leerCuenta(cuentaId);
    },

    leerCuenta,

    async actualizarCuenta(cuentaId, datos) {
      await tx.cuenta.updateMany({
        where: { id: cuentaId, sucursal_id: sucursalId },
        data: { ...datos, version: { increment: 1 } },
      });
    },

    buscarProducto(productoId) {
      return tx.producto.findFirst({
        where: { id: productoId, sucursal_id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
        select: seleccionProductoVenta,
      });
    },

    async descontarStock(productoId, cantidad) {
      // Condición y descuento en una sola sentencia: dos ventas a la vez no pueden dejarlo en negativo
      const r = await tx.producto.updateMany({
        where: { id: productoId, sucursal_id: sucursalId, stock_actual: { gte: cantidad } },
        data: { stock_actual: { decrement: cantidad } },
      });
      return r.count === 0 ? null : saldoProducto(productoId);
    },

    async devolverStock(productoId, cantidad) {
      await tx.producto.updateMany({
        where: { id: productoId, sucursal_id: sucursalId },
        data: { stock_actual: { increment: cantidad } },
      });
      return saldoProducto(productoId);
    },

    crearItem(datos) {
      return tx.itemCuenta.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true } });
    },

    async moverItemACuenta(itemId, cuentaId) {
      const r = await tx.itemCuenta.updateMany({
        where: { id: itemId, sucursal_id: sucursalId, estado: 'ACTIVO' },
        data: { cuenta_id: cuentaId },
      });
      return r.count > 0;
    },

    async actualizarItem(itemId, datos) {
      const r = await tx.itemCuenta.updateMany({
        where: { id: itemId, sucursal_id: sucursalId, estado: 'ACTIVO' },
        data: datos,
      });
      return r.count > 0;
    },

    async anularItem(itemId, { usuarioId, fecha, motivo }) {
      const r = await tx.itemCuenta.updateMany({
        where: { id: itemId, sucursal_id: sucursalId, estado: 'ACTIVO' },
        data: { estado: 'ANULADO', anulado_por_id: usuarioId, anulado_en: fecha, motivo_anulacion: motivo },
      });
      return r.count > 0;
    },

    salidasDeItem(itemId) {
      return tx.movimientoInventario.findMany({
        where: { sucursal_id: sucursalId, tipo: 'VENTA', referencia_tipo: 'item_cuenta', referencia_id: itemId },
        select: { producto_id: true, cantidad: true, costo_unitario: true },
        orderBy: { fecha: 'asc' },
      });
    },

    async crearMovimientoInventario(datos) {
      await tx.movimientoInventario.create({ data: { ...datos, sucursal_id: sucursalId } });
    },

    async crearDescuento(datos) {
      await tx.descuento.create({ data: datos });
    },

    async descontarItem(itemId, monto) {
      await tx.itemCuenta.updateMany({
        where: { id: itemId, sucursal_id: sucursalId, estado: 'ACTIVO' },
        data: { descuento: { increment: monto } },
      });
    },

    async bloquearCliente(clienteId) {
      await tx.$queryRaw`
        SELECT id FROM cliente WHERE id = ${clienteId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return tx.cliente.findFirst({
        where: { id: clienteId, sucursal_id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
        select: seleccionClienteFiado,
      });
    },

    async deudaCliente(clienteId) {
      const r = await tx.cuenta.aggregate({
        where: { sucursal_id: sucursalId, cliente_id: clienteId, estado: 'CREDITO' },
        _sum: { saldo: true },
      });
      return r._sum.saldo ?? new Prisma.Decimal(0);
    },

    buscarSesion(sesionId) {
      return tx.sesionMesa.findFirst({
        where: { id: sesionId, sucursal_id: sucursalId },
        select: {
          id: true,
          cuenta_id: true,
          mesa_id: true,
          estado: true,
          modalidad: true,
          minutos_contratados: true,
        },
      });
    },

    async cambiarEstadoSesion(sesionId, desde, hacia) {
      const r = await tx.sesionMesa.updateMany({
        where: { id: sesionId, sucursal_id: sucursalId, estado: desde },
        data: { estado: hacia, version: { increment: 1 } },
      });
      return r.count > 0;
    },

    async crearPausa(sesionId, usuarioId, ahora) {
      await tx.pausaSesion.create({ data: { sesion_id: sesionId, usuario_id: usuarioId, inicia_en: ahora } });
    },

    async cerrarPausas(sesionId, ahora) {
      const abiertas = await tx.pausaSesion.findMany({
        where: { sesion_id: sesionId, termina_en: null, sesion: { sucursal_id: sucursalId } },
        select: { id: true, inicia_en: true },
      });
      for (const pausa of abiertas) {
        // La base exige termina_en > inicia_en, aunque se pause y reanude en el mismo milisegundo
        const fin = new Date(Math.max(ahora.getTime(), pausa.inicia_en.getTime() + 1));
        await tx.pausaSesion.update({ where: { id: pausa.id }, data: { termina_en: fin } });
      }
    },

    async actualizarSesion(sesionId, datos) {
      await tx.sesionMesa.updateMany({
        where: { id: sesionId, sucursal_id: sucursalId },
        data: { ...datos, version: { increment: 1 } },
      });
    },

    async crearTraspaso(datos) {
      await tx.traspasoMesa.create({ data: datos });
    },

    metodosPago(organizacionId, ids) {
      return tx.metodoPago.findMany({
        where: { organizacion_id: organizacionId, estado: 'ACTIVO', id: { in: ids } },
        select: { id: true, codigo: true, nombre: true, afecta_efectivo: true, requiere_referencia: true },
      });
    },

    async crearPago(datos) {
      await tx.pago.create({ data: { ...datos, sucursal_id: sucursalId } });
    },

    buscarPago(pagoId) {
      return tx.pago.findFirst({
        where: { id: pagoId, sucursal_id: sucursalId },
        select: { id: true, cuenta_id: true, monto: true, estado: true, metodo_pago: { select: { nombre: true } } },
      });
    },

    async resolverPago(pagoId, datos) {
      const r = await tx.pago.updateMany({
        where: { id: pagoId, sucursal_id: sucursalId, estado: 'PENDIENTE' },
        data: datos,
      });
      return r.count > 0;
    },

    async emisorTicket(usuarioId) {
      const local = await tx.sucursal.findFirstOrThrow({
        where: { id: sucursalId },
        select: {
          nombre: true,
          direccion: true,
          telefono: true,
          zona_horaria: true,
          organizacion: { select: { nombre_comercial: true, nit: true } },
          configuracion_ticket: {
            select: { nombre_negocio: true, encabezado: true, pie: true, mostrar_documento: true },
          },
        },
      });
      const usuario = await tx.usuario.findUnique({ where: { id: usuarioId }, ...nombrePersona });
      const config = local.configuracion_ticket;
      return {
        negocio: config?.nombre_negocio ?? local.organizacion.nombre_comercial,
        sucursal: local.nombre,
        direccion: local.direccion,
        telefono: local.telefono,
        nit: config?.mostrar_documento === false ? null : local.organizacion.nit,
        encabezado: config?.encabezado ?? null,
        pie: config?.pie ?? null,
        zonaHoraria: local.zona_horaria,
        cajero: [usuario?.persona.nombres, usuario?.persona.apellidos].filter(Boolean).join(' '),
      };
    },

    siguienteNumeroTicket: () => siguienteNumero('TICKET'),

    async crearComprobante(datos) {
      await tx.comprobante.create({ data: { ...datos, sucursal_id: sucursalId } });
    },

    async anularComprobantes(cuentaId, ahora) {
      await tx.comprobante.updateMany({
        where: { cuenta_id: cuentaId, sucursal_id: sucursalId, estado: 'EMITIDO' },
        data: { estado: 'ANULADO', anulado_en: ahora },
      });
    },

    async reservarClave(datos) {
      await tx.claveIdempotencia.create({ data: { ...datos, sucursal_id: sucursalId } });
    },

    async guardarRespuestaClave(clave, respuesta) {
      await tx.claveIdempotencia.update({
        where: { sucursal_id_clave: { sucursal_id: sucursalId, clave } },
        data: { respuesta },
      });
    },
  };
}
