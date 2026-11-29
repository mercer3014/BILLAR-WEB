import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { AnchoPapel, Prisma } from '../generated/prisma/client.js';

const seleccionTicket = {
  ancho_papel: true,
  nombre_negocio: true,
  encabezado: true,
  pie: true,
  mostrar_documento: true,
  abrir_gaveta: true,
  imprimir_al_cobrar: true,
  nombre_impresora: true,
} satisfies Prisma.ConfiguracionTicketSelect;

export type TicketFila = Prisma.ConfiguracionTicketGetPayload<{ select: typeof seleccionTicket }>;

export interface DatosTicket {
  ancho_papel: AnchoPapel;
  nombre_negocio: string;
  encabezado: string | null;
  pie: string | null;
  mostrar_documento: boolean;
  abrir_gaveta: boolean;
  imprimir_al_cobrar: boolean;
  nombre_impresora: string | null;
}

/** Configuración del ticket de cobro por sucursal. */
@Injectable()
export class TicketModel {
  constructor(private readonly db: PrismaService) {}

  buscar(sucursalId: string): Promise<TicketFila | null> {
    return this.db.configuracionTicket.findUnique({ where: { sucursal_id: sucursalId }, select: seleccionTicket });
  }

  guardar(sucursalId: string, datos: DatosTicket): Promise<TicketFila> {
    return this.db.configuracionTicket.upsert({
      where: { sucursal_id: sucursalId },
      create: { sucursal_id: sucursalId, ...datos },
      update: datos,
      select: seleccionTicket,
    });
  }

  nombreSucursal(organizacionId: string, sucursalId: string): Promise<string | null> {
    return this.db.sucursal
      .findFirst({
        where: { id: sucursalId, organizacion_id: organizacionId, eliminado_en: null },
        select: { nombre: true },
      })
      .then((s) => s?.nombre ?? null);
  }
}