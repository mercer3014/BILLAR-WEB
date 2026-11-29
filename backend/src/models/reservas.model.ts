import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { EstadoReserva, Prisma } from '../generated/prisma/client.js';
import type { MetodoPagoFila } from './cuentas.model.js';

const persona = {
  select: { persona: { select: { nombres: true, apellidos: true } } },
} satisfies Prisma.UsuarioDefaultArgs;

const seleccionReserva = {
  id: true,
  mesa_id: true,
  cliente_id: true,
  nombre_contacto: true,
  telefono_contacto: true,
  inicia_en: true,
  termina_en: true,
  personas: true,
  monto_sena: true,
  pago_sena_id: true,
  estado: true,
  notas: true,
  creado_en: true,
  mesa: {
    select: {
      id: true,
      codigo: true,
      nombre: true,
      zona: { select: { nombre: true } },
      tipo_mesa: { select: { cobra_tiempo: true } },
    },
  },
  cliente: { select: { id: true, nombre: true, telefono: true } },
  registrada_por: persona,
} satisfies Prisma.ReservaSelect;

const seleccionMesaAgenda = {
  id: true,
  codigo: true,
  nombre: true,
  estado_fisico: true,
  zona: { select: { nombre: true } },
  tipo_mesa: { select: { cobra_tiempo: true } },
} satisfies Prisma.MesaSelect;

export type ReservaFila = Prisma.ReservaGetPayload<{ select: typeof seleccionReserva }>;
export type MesaAgendaFila = Prisma.MesaGetPayload<{ select: typeof seleccionMesaAgenda }>;

export interface MesaReservaBloqueada {
  id: string;
  nombre: string;
  estado_fisico: string;
}

type SinSucursal<T> = Omit<T, 'sucursal_id'>;

/** Lecturas y escrituras de reservas dentro de una transacción, siempre aisladas por sucursal. */
export interface OperacionesReserva {
  bloquearMesa(mesaId: string): Promise<MesaReservaBloqueada | null>;
  buscarCliente(clienteId: string): Promise<{ id: string; nombre: string } | null>;
  bloquearReserva(reservaId: string): Promise<ReservaFila | null>;
  existeSolape(mesaId: string, iniciaEn: Date, terminaEn: Date, excluirReservaId?: string): Promise<boolean>;
  hayJornadaAbierta(): Promise<boolean>;
  turnoAbierto(usuarioId: string): Promise<{ id: string; jornada_id: string } | null>;
  metodoPago(organizacionId: string, id: string): Promise<MetodoPagoFila | null>;
  siguienteNumeroCuenta(): Promise<number>;
  crearCuenta(datos: SinSucursal<Prisma.CuentaUncheckedCreateInput>): Promise<{ id: string; numero: number }>;
  actualizarCuenta(cuentaId: string, datos: Prisma.CuentaUncheckedUpdateManyInput): Promise<void>;
  crearItem(datos: SinSucursal<Prisma.ItemCuentaUncheckedCreateInput>): Promise<void>;
  crearPago(datos: SinSucursal<Prisma.PagoUncheckedCreateInput>): Promise<{ id: string }>;
  crearReserva(datos: SinSucursal<Prisma.ReservaUncheckedCreateInput>): Promise<ReservaFila>;
  actualizarReserva(reservaId: string, datos: Prisma.ReservaUncheckedUpdateManyInput): Promise<ReservaFila | null>;
  cambiarEstadoReserva(
    reservaId: string,
    desde: EstadoReserva[],
    hacia: EstadoReserva,
  ): Promise<ReservaFila | null>;
}

/** CAPA MODEL: reservas por sucursal. Toda consulta filtra por `sucursal_id`. */
@Injectable()
export class ReservasModel {
  constructor(private readonly db: PrismaService) {}

  obtenerSucursal(sucursalId: string): Promise<{ zona_horaria: string } | null> {
    return this.db.sucursal.findFirst({
      where: { id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
      select: { zona_horaria: true },
    });
  }

  async listarDelDia(
    sucursalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<{ mesas: MesaAgendaFila[]; reservas: ReservaFila[] }> {
    const [mesas, reservas] = await Promise.all([
      this.db.mesa.findMany({
        where: { sucursal_id: sucursalId, eliminado_en: null },
        select: seleccionMesaAgenda,
        orderBy: [{ orden: 'asc' }, { codigo: 'asc' }],
      }),
      this.db.reserva.findMany({
        where: {
          sucursal_id: sucursalId,
          inicia_en: { lt: hasta },
          termina_en: { gt: desde },
        },
        select: seleccionReserva,
        orderBy: [{ inicia_en: 'asc' }, { creado_en: 'asc' }],
      }),
    ]);
    return { mesas, reservas };
  }

  transaccion<T>(sucursalId: string, fn: (op: OperacionesReserva) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesReserva {
  const leerReserva = (reservaId: string) =>
    tx.reserva.findFirst({
      where: { id: reservaId, sucursal_id: sucursalId },
      select: seleccionReserva,
    });

  return {
    async bloquearMesa(mesaId) {
      await tx.$queryRaw`
        SELECT id FROM mesa WHERE id = ${mesaId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return tx.mesa.findFirst({
        where: { id: mesaId, sucursal_id: sucursalId, eliminado_en: null },
        select: { id: true, nombre: true, estado_fisico: true },
      });
    },

    buscarCliente(clienteId) {
      return tx.cliente.findFirst({
        where: { id: clienteId, sucursal_id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
        select: { id: true, nombre: true },
      });
    },

    async bloquearReserva(reservaId) {
      await tx.$queryRaw`
        SELECT id FROM reserva WHERE id = ${reservaId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return leerReserva(reservaId);
    },

    async existeSolape(mesaId, iniciaEn, terminaEn, excluirReservaId) {
      const n = await tx.reserva.count({
        where: {
          sucursal_id: sucursalId,
          mesa_id: mesaId,
          estado: { in: ['PENDIENTE', 'CONFIRMADA'] },
          inicia_en: { lt: terminaEn },
          termina_en: { gt: iniciaEn },
          ...(excluirReservaId ? { id: { not: excluirReservaId } } : {}),
        },
      });
      return n > 0;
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

    async siguienteNumeroCuenta() {
      const fila = await tx.correlativo.upsert({
        where: { sucursal_id_tipo: { sucursal_id: sucursalId, tipo: 'CUENTA' } },
        create: { sucursal_id: sucursalId, tipo: 'CUENTA', ultimo_numero: 1 },
        update: { ultimo_numero: { increment: 1 } },
        select: { ultimo_numero: true },
      });
      return fila.ultimo_numero;
    },

    crearCuenta(datos) {
      return tx.cuenta.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true, numero: true } });
    },

    async actualizarCuenta(cuentaId, datos) {
      await tx.cuenta.updateMany({
        where: { id: cuentaId, sucursal_id: sucursalId },
        data: { ...datos, version: { increment: 1 } },
      });
    },

    async crearItem(datos) {
      await tx.itemCuenta.create({ data: { ...datos, sucursal_id: sucursalId } });
    },

    crearPago(datos) {
      return tx.pago.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true } });
    },

    crearReserva(datos) {
      return tx.reserva.create({
        data: { ...datos, sucursal_id: sucursalId },
        select: seleccionReserva,
      });
    },

    async actualizarReserva(reservaId, datos) {
      const r = await tx.reserva.updateMany({
        where: { id: reservaId, sucursal_id: sucursalId },
        data: datos,
      });
      if (r.count === 0) return null;
      return leerReserva(reservaId);
    },

    async cambiarEstadoReserva(reservaId, desde, hacia) {
      const r = await tx.reserva.updateMany({
        where: { id: reservaId, sucursal_id: sucursalId, estado: { in: desde } },
        data: { estado: hacia },
      });
      if (r.count === 0) return null;
      return leerReserva(reservaId);
    },
  };
}
