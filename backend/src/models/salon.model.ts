import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionSucursalSalon = {
  id: true,
  nombre: true,
  zona_horaria: true,
  hora_corte_jornada: true,
} satisfies Prisma.SucursalSelect;

const seleccionTurnoSalon = {
  id: true,
  numero: true,
  abierto_en: true,
  caja: { select: { nombre: true } },
} satisfies Prisma.TurnoCajaSelect;

const seleccionMesaSalon = {
  id: true,
  codigo: true,
  nombre: true,
  descripcion: true,
  color_insignia: true,
  orden: true,
  version: true,
  estado_fisico: true,
  tipo_mesa: {
    select: {
      codigo: true,
      nombre: true,
      cobra_tiempo: true,
    },
  },
  zona: {
    select: {
      id: true,
      nombre: true,
    },
  },
  imagen: {
    select: {
      ruta: true,
    },
  },
  tarifa: {
    select: {
      estado: true,
      modalidad: true,
      franjas: {
        select: {
          nombre: true,
          dias_semana: true,
          hora_inicio: true,
          hora_fin: true,
          precio_hora: true,
        },
      },
    },
  },
} satisfies Prisma.MesaSelect;

const seleccionCuentaAbiertaSalon = {
  id: true,
  origen: true,
  descuento_total: true,
  total_pagado: true,
  cliente: {
    select: {
      nombre: true,
    },
  },
  mesa_id: true,
  abierta_en: true,
  reserva: {
    select: {
      mesa_id: true,
    },
  },
  sesiones_mesa: {
    select: {
      id: true,
      mesa_id: true,
      modalidad: true,
      minutos_contratados: true,
      jugadores: true,
      inicia_en: true,
      tarifa_aplicada: true,
      estado: true,
      pausas: {
        select: {
          inicia_en: true,
          termina_en: true,
        },
        orderBy: { inicia_en: 'asc' },
      },
    },
    orderBy: { inicia_en: 'asc' },
  },
  items: {
    where: { estado: 'ACTIVO' },
    select: {
      tipo: true,
      subtotal: true,
      sesion_mesa_id: true,
    },
  },
} satisfies Prisma.CuentaSelect;

const seleccionReservaSalon = {
  id: true,
  mesa_id: true,
  inicia_en: true,
  termina_en: true,
  nombre_contacto: true,
  personas: true,
} satisfies Prisma.ReservaSelect;

export type SucursalSalonFila = Prisma.SucursalGetPayload<{ select: typeof seleccionSucursalSalon }>;
export type TurnoSalonFila = Prisma.TurnoCajaGetPayload<{ select: typeof seleccionTurnoSalon }>;
export type MesaSalonFila = Prisma.MesaGetPayload<{ select: typeof seleccionMesaSalon }>;
export type CuentaAbiertaSalonFila = Prisma.CuentaGetPayload<{ select: typeof seleccionCuentaAbiertaSalon }>;
export type ReservaSalonFila = Prisma.ReservaGetPayload<{ select: typeof seleccionReservaSalon }>;

export interface DatosOperacionSalon {
  turno: TurnoSalonFila | null;
  mesas: MesaSalonFila[];
  cuentasAbiertas: CuentaAbiertaSalonFila[];
  reservas: ReservaSalonFila[];
}

/**
 * CAPA MODEL: lecturas agrupadas para GET /api/v1/salon filtrando siempre por `sucursal_id`.
 *
 * Conteo de consultas (complejidad O(1), independiente del número de mesas — nunca N+1):
 * - 5 llamadas Prisma por petición:
 *   1) `sucursal.findFirst` (zona horaria y hora de corte de jornada)
 *   2..5) En paralelo (`Promise.all`): `turnoCaja.findFirst`, `mesa.findMany`,
 *         `cuenta.findMany` (ABIERTA con sesiones, pausas e ítems activos) y `reserva.findMany`.
 * - En PostgreSQL, Prisma 7 agrupa las relaciones incluidas con cláusulas `IN (...)`,
 *   generando un número fijo de sentencias SQL (hasta ~13 en total con todas las tablas pobladas),
 *   sin importar si el salón tiene 5 o 100 mesas.
 */
@Injectable()
export class SalonModel {
  constructor(private readonly db: PrismaService) {}

  buscarSucursal(sucursalId: string): Promise<SucursalSalonFila | null> {
    return this.db.sucursal.findFirst({
      where: { id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
      select: seleccionSucursalSalon,
    });
  }

  async cargarOperacion(
    sucursalId: string,
    ahora: Date,
    finJornada: Date,
  ): Promise<DatosOperacionSalon> {
    const [turno, mesas, cuentasAbiertas, reservas] = await Promise.all([
      this.db.turnoCaja.findFirst({
        where: { sucursal_id: sucursalId, estado: 'ABIERTO' },
        select: seleccionTurnoSalon,
        orderBy: { abierto_en: 'desc' },
      }),
      this.db.mesa.findMany({
        where: { sucursal_id: sucursalId, eliminado_en: null },
        select: seleccionMesaSalon,
        orderBy: [{ orden: 'asc' }, { codigo: 'asc' }],
      }),
      this.db.cuenta.findMany({
        where: { sucursal_id: sucursalId, estado: 'ABIERTA' },
        select: seleccionCuentaAbiertaSalon,
      }),
      this.db.reserva.findMany({
        where: {
          sucursal_id: sucursalId,
          estado: { in: ['PENDIENTE', 'CONFIRMADA'] },
          termina_en: { gt: ahora },
          inicia_en: { lt: finJornada },
        },
        select: seleccionReservaSalon,
        orderBy: { inicia_en: 'asc' },
      }),
    ]);

    return { turno, mesas, cuentasAbiertas, reservas };
  }
}
