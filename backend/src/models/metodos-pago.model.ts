import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { MetodoPagoFila } from './cuentas.model.js';

/** CAPA MODEL: métodos de pago (catálogo de la organización, no de la sucursal). */
@Injectable()
export class MetodosPagoModel {
  constructor(private readonly db: PrismaService) {}

  listarActivos(organizacionId: string): Promise<MetodoPagoFila[]> {
    return this.db.metodoPago.findMany({
      where: { organizacion_id: organizacionId, estado: 'ACTIVO' },
      select: { id: true, codigo: true, nombre: true, afecta_efectivo: true, requiere_referencia: true },
      orderBy: [{ orden: 'asc' }, { nombre: 'asc' }],
    });
  }
}
