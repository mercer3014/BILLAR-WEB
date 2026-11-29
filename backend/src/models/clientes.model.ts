import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionCliente = {
  id: true,
  nombre: true,
  telefono: true,
  numero_documento: true,
  complemento: true,
  limite_credito: true,
  // Solo lo fiado que sigue sin pagarse
  cuentas: { where: { estado: 'CREDITO' }, select: { saldo: true } },
} satisfies Prisma.ClienteSelect;

export type ClienteFila = Prisma.ClienteGetPayload<{ select: typeof seleccionCliente }>;

/** CAPA MODEL: clientes. Toda consulta filtra por sucursal. */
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
        ...(contiene ? { OR: [{ nombre: contiene }, { telefono: contiene }, { numero_documento: contiene }] } : {}),
      },
      select: seleccionCliente,
      orderBy: { nombre: 'asc' },
      take: 20,
    });
  }
}
