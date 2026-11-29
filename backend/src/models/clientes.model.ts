import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { MetodoPagoFila } from './cuentas.model.js';

const seleccionCliente = {
  id: true,
  tipo: true,
  nombre: true,
  telefono: true,
  correo: true,
  tipo_documento: true,
  numero_documento: true,
  complemento: true,
  razon_social: true,
  limite_credito: true,
  notas: true,
  creado_en: true,
  // Solo lo fiado que sigue sin pagarse
  cuentas: { where: { estado: 'CREDITO', saldo: { gt: 0 } }, select: { saldo: true } },
} satisfies Prisma.ClienteSelect;

const seleccionCuentaFiada = {
  id: true,
  numero: true,
  estado: true,
  abierta_en: true,
  cerrada_en: true,
  total: true,
  total_pagado: true,
  saldo: true,
  mesa: { select: { nombre: true } },
  sesiones_mesa: {
    select: { mesa: { select: { nombre: true } } },
    orderBy: { inicia_en: 'desc' },
    take: 1,
  },
  pagos: {
    select: {
      id: true,
      monto: true,
      estado: true,
      es_cobro_de_fiado: true,
      referencia: true,
      fecha: true,
      metodo_pago: { select: { codigo: true, nombre: true } },
    },
    orderBy: { fecha: 'asc' },
  },
} satisfies Prisma.CuentaSelect;

const seleccionCuentaHistorial = {
  id: true,
  numero: true,
  estado: true,
  abierta_en: true,
  cerrada_en: true,
  total: true,
  total_pagado: true,
  saldo: true,
  mesa: { select: { nombre: true } },
  sesiones_mesa: {
    select: { mesa: { select: { nombre: true } } },
    orderBy: { inicia_en: 'desc' },
    take: 1,
  },
  items: {
    where: { estado: 'ACTIVO' },
    select: { descripcion: true, cantidad: true, subtotal: true },
    orderBy: { agregado_en: 'asc' },
  },
} satisfies Prisma.CuentaSelect;

export type ClienteFila = Prisma.ClienteGetPayload<{ select: typeof seleccionCliente }>;
export type CuentaFiadaFila = Prisma.CuentaGetPayload<{ select: typeof seleccionCuentaFiada }>;
export type CuentaHistorialFila = Prisma.CuentaGetPayload<{ select: typeof seleccionCuentaHistorial }>;

export interface EstadoCuentaFilas {
  cliente: ClienteFila;
  cuentasPendientes: CuentaFiadaFila[];
  historial: CuentaHistorialFila[];
}

export interface CuentaFiadaBloqueada {
  id: string;
  numero: number;
  total: Prisma.Decimal;
  total_pagado: Prisma.Decimal;
  saldo: Prisma.Decimal;
}

export interface PagoCreadoFila {
  id: string;
  cuenta_id: string;
  monto: Prisma.Decimal;
  estado: 'PENDIENTE' | 'CONFIRMADO' | 'RECHAZADO' | 'REVERTIDO';
  es_cobro_de_fiado: boolean;
  referencia: string | null;
  fecha: Date;
}

type SinSucursal<T> = Omit<T, 'sucursal_id'>;

/** Lecturas y escrituras de clientes dentro de una transacción, siempre aisladas por sucursal. */
export interface OperacionesCliente {
  bloquearCliente(clienteId: string): Promise<ClienteFila | null>;
  crearCliente(datos: SinSucursal<Prisma.ClienteUncheckedCreateInput>): Promise<ClienteFila>;
  actualizarCliente(clienteId: string, datos: Prisma.ClienteUncheckedUpdateManyInput): Promise<ClienteFila | null>;
  eliminarCliente(clienteId: string, ahora: Date): Promise<void>;
  deudaCliente(clienteId: string): Promise<Prisma.Decimal>;
  bloquearCuentasFiadas(clienteId: string, cuentaId?: string): Promise<CuentaFiadaBloqueada[]>;
  hayJornadaAbierta(): Promise<boolean>;
  turnoAbierto(usuarioId: string): Promise<{ id: string; jornada_id: string } | null>;
  metodoPago(organizacionId: string, id: string): Promise<MetodoPagoFila | null>;
  crearPago(datos: SinSucursal<Prisma.PagoUncheckedCreateInput>): Promise<PagoCreadoFila>;
  actualizarCuenta(cuentaId: string, datos: Prisma.CuentaUncheckedUpdateManyInput): Promise<void>;
  reservarClave(datos: SinSucursal<Prisma.ClaveIdempotenciaUncheckedCreateInput>): Promise<void>;
  guardarRespuestaClave(clave: string, respuesta: Prisma.InputJsonValue): Promise<void>;
}

/** CAPA MODEL: clientes y su estado de cuenta. Toda consulta filtra por sucursal. */
@Injectable()
export class ClientesModel {
  constructor(private readonly db: PrismaService) {}

  buscar(sucursalId: string, texto: string | undefined): Promise<ClienteFila[]> {
    const contiene = texto ? { contains: texto, mode: 'insensitive' as const } : null;
    return this.db.cliente.findMany({
      where: {
        sucursal_id: sucursalId,
        estado: 'ACTIVO',
        eliminado_en: null,
        ...(contiene
          ? {
              OR: [
                { nombre: contiene },
                { telefono: contiene },
                { numero_documento: contiene },
                { razon_social: contiene },
              ],
            }
          : {}),
      },
      select: seleccionCliente,
      orderBy: { nombre: 'asc' },
      take: 100,
    });
  }

  async obtenerEstadoCuenta(sucursalId: string, clienteId: string): Promise<EstadoCuentaFilas | null> {
    const cliente = await this.db.cliente.findFirst({
      where: { id: clienteId, sucursal_id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
      select: seleccionCliente,
    });
    if (!cliente) return null;

    const [cuentasPendientes, historial] = await Promise.all([
      this.db.cuenta.findMany({
        where: { sucursal_id: sucursalId, cliente_id: clienteId, estado: 'CREDITO', saldo: { gt: 0 } },
        select: seleccionCuentaFiada,
        orderBy: [{ abierta_en: 'asc' }, { numero: 'asc' }],
      }),
      this.db.cuenta.findMany({
        where: {
          sucursal_id: sucursalId,
          cliente_id: clienteId,
          estado: { in: ['ABIERTA', 'COBRADA', 'CREDITO'] },
        },
        select: seleccionCuentaHistorial,
        orderBy: [{ abierta_en: 'desc' }, { numero: 'desc' }],
        take: 50,
      }),
    ]);

    return { cliente, cuentasPendientes, historial };
  }

  buscarClave(
    sucursalId: string,
    clave: string,
  ): Promise<{ hash_solicitud: string; respuesta: Prisma.JsonValue } | null> {
    return this.db.claveIdempotencia.findFirst({
      where: { sucursal_id: sucursalId, clave },
      select: { hash_solicitud: true, respuesta: true },
    });
  }

  transaccion<T>(sucursalId: string, fn: (op: OperacionesCliente) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesCliente {
  const leerCliente = (clienteId: string) =>
    tx.cliente.findFirst({
      where: { id: clienteId, sucursal_id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
      select: seleccionCliente,
    });

  return {
    async bloquearCliente(clienteId) {
      await tx.$queryRaw`
        SELECT id FROM cliente WHERE id = ${clienteId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return leerCliente(clienteId);
    },

    crearCliente(datos) {
      return tx.cliente.create({
        data: { ...datos, sucursal_id: sucursalId },
        select: seleccionCliente,
      });
    },

    async actualizarCliente(clienteId, datos) {
      const r = await tx.cliente.updateMany({
        where: { id: clienteId, sucursal_id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
        data: datos,
      });
      if (r.count === 0) return null;
      return leerCliente(clienteId);
    },

    async eliminarCliente(clienteId, ahora) {
      await tx.cliente.updateMany({
        where: { id: clienteId, sucursal_id: sucursalId, eliminado_en: null },
        data: { estado: 'INACTIVO', eliminado_en: ahora },
      });
    },

    async deudaCliente(clienteId) {
      const r = await tx.cuenta.aggregate({
        where: { sucursal_id: sucursalId, cliente_id: clienteId, estado: 'CREDITO', saldo: { gt: 0 } },
        _sum: { saldo: true },
      });
      return r._sum.saldo ?? new Prisma.Decimal(0);
    },

    async bloquearCuentasFiadas(clienteId, cuentaId) {
      if (cuentaId) {
        await tx.$queryRaw`
          SELECT id FROM cuenta
          WHERE id = ${cuentaId}::uuid AND sucursal_id = ${sucursalId}::uuid AND cliente_id = ${clienteId}::uuid
          FOR UPDATE
        `;
      } else {
        await tx.$queryRaw`
          SELECT id FROM cuenta
          WHERE sucursal_id = ${sucursalId}::uuid AND cliente_id = ${clienteId}::uuid AND estado = 'CREDITO'
          ORDER BY abierta_en ASC, numero ASC
          FOR UPDATE
        `;
      }
      return tx.cuenta.findMany({
        where: {
          sucursal_id: sucursalId,
          cliente_id: clienteId,
          estado: 'CREDITO',
          saldo: { gt: 0 },
          ...(cuentaId ? { id: cuentaId } : {}),
        },
        select: { id: true, numero: true, total: true, total_pagado: true, saldo: true },
        orderBy: [{ abierta_en: 'asc' }, { numero: 'asc' }],
      });
    },

    async hayJornadaAbierta() {
      const n = await tx.jornada.count({
        where: { sucursal_id: sucursalId, estado: { in: ['ABIERTA', 'REABIERTA'] } },
      });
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

    metodoPago(organizacionId, id) {
      return tx.metodoPago.findFirst({
        where: { id, organizacion_id: organizacionId, estado: 'ACTIVO' },
        select: { id: true, codigo: true, nombre: true, afecta_efectivo: true, requiere_referencia: true },
      });
    },

    crearPago(datos) {
      return tx.pago.create({
        data: { ...datos, sucursal_id: sucursalId },
        select: {
          id: true,
          cuenta_id: true,
          monto: true,
          estado: true,
          es_cobro_de_fiado: true,
          referencia: true,
          fecha: true,
        },
      });
    },

    async actualizarCuenta(cuentaId, datos) {
      await tx.cuenta.updateMany({
        where: { id: cuentaId, sucursal_id: sucursalId },
        data: { ...datos, version: { increment: 1 } },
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
