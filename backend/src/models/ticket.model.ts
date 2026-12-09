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
  mostrar_cliente: true,
  mostrar_mesa: true,
  mostrar_cajero: true,
  mostrar_tiempo: true,
  mostrar_logo: true,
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
  mostrar_cliente: boolean;
  mostrar_mesa: boolean;
  mostrar_cajero: boolean;
  mostrar_tiempo: boolean;
  mostrar_logo: boolean;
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

  /**
   * Logo que se imprime: el propio del ticket o, si no hay, el del negocio.
   * Solo archivos de la organización de la sesión.
   */
  async logo(organizacionId: string, sucursalId: string): Promise<{ id: string; ruta: string } | null> {
    const imagen = { select: { id: true, ruta: true, organizacion_id: true } } as const;
    const [config, org] = await Promise.all([
      this.db.configuracionTicket.findUnique({ where: { sucursal_id: sucursalId }, select: { logo: imagen } }),
      this.db.organizacion.findUnique({ where: { id: organizacionId }, select: { logo: imagen } }),
    ]);
    const elegido = [config?.logo, org?.logo].find((l) => l && l.organizacion_id === organizacionId);
    return elegido ? { id: elegido.id, ruta: elegido.ruta } : null;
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