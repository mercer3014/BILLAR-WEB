import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { AnchoPapel, Prisma } from '../generated/prisma/client.js';

const seleccionTicket = {
  id: true,
  numero: true,
  veces_impreso: true,
  contenido: true,
} satisfies Prisma.ComprobanteSelect;

const seleccionReciente = {
  cuenta_id: true,
  numero: true,
  total: true,
  emitido_en: true,
  veces_impreso: true,
  contenido: true,
  cuenta: { select: { numero: true } },
} satisfies Prisma.ComprobanteSelect;

export type TicketFila = Prisma.ComprobanteGetPayload<{ select: typeof seleccionTicket }>;
export type TicketRecienteFila = Prisma.ComprobanteGetPayload<{ select: typeof seleccionReciente }>;

/** CAPA MODEL: comprobantes. Toda consulta filtra por sucursal. */
@Injectable()
export class ComprobantesModel {
  constructor(private readonly db: PrismaService) {}

  /** Ticket vigente de la cuenta (los anulados no se reimprimen). */
  ticketDeCuenta(sucursalId: string, cuentaId: string): Promise<TicketFila | null> {
    return this.db.comprobante.findFirst({
      where: { sucursal_id: sucursalId, cuenta_id: cuentaId, tipo: 'TICKET', estado: 'EMITIDO' },
      select: seleccionTicket,
      orderBy: { numero: 'desc' },
    });
  }

  /** Cuenta una impresión. Con `soloPrimera` devuelve false si ya se había impreso. */
  async marcarImpreso(sucursalId: string, id: string, soloPrimera: boolean): Promise<boolean> {
    // Condición y suma en una sola sentencia: dos equipos a la vez no sacan dos «primeras copias»
    const r = await this.db.comprobante.updateMany({
      where: { id, sucursal_id: sucursalId, ...(soloPrimera ? { veces_impreso: 0 } : {}) },
      data: { veces_impreso: { increment: 1 } },
    });
    return r.count > 0;
  }

  async anchoPapel(sucursalId: string): Promise<AnchoPapel | null> {
    const config = await this.db.configuracionTicket.findFirst({
      where: { sucursal_id: sucursalId },
      select: { ancho_papel: true },
    });
    return config?.ancho_papel ?? null;
  }

  recientes(sucursalId: string): Promise<TicketRecienteFila[]> {
    return this.db.comprobante.findMany({
      where: { sucursal_id: sucursalId, tipo: 'TICKET', estado: 'EMITIDO' },
      select: seleccionReciente,
      orderBy: { emitido_en: 'desc' },
      take: 30,
    });
  }
}
