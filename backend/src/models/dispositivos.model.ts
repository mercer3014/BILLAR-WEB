import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma, TipoDispositivo } from '../generated/prisma/client.js';

const seleccionDispositivo = {
  id: true,
  sucursal_id: true,
  nombre: true,
  tipo: true,
  ultimo_uso_en: true,
  estado: true,
  registrado_por: true,
  creado_en: true,
} satisfies Prisma.DispositivoSelect;

export type DispositivoFila = Prisma.DispositivoGetPayload<{ select: typeof seleccionDispositivo }>;

export interface DatosCrearDispositivo {
  sucursal_id: string;
  nombre: string;
  tipo: TipoDispositivo;
  hash_token: string;
  registrado_por: string;
}

/**
 * CAPA MODEL: acceso a dispositivos registrados por sucursal.
 * Nunca selecciona ni devuelve `hash_token`. Toda consulta filtra por `sucursal_id`.
 */
@Injectable()
export class DispositivosModel {
  constructor(private readonly db: PrismaService) {}

  listar(sucursalId: string): Promise<DispositivoFila[]> {
    return this.db.dispositivo.findMany({
      where: { sucursal_id: sucursalId },
      select: seleccionDispositivo,
      orderBy: [{ estado: 'asc' }, { creado_en: 'desc' }],
    });
  }

  buscarPorId(sucursalId: string, id: string): Promise<DispositivoFila | null> {
    return this.db.dispositivo.findFirst({
      where: { id, sucursal_id: sucursalId },
      select: seleccionDispositivo,
    });
  }

  crear(datos: DatosCrearDispositivo): Promise<DispositivoFila> {
    return this.db.dispositivo.create({
      data: {
        sucursal_id: datos.sucursal_id,
        nombre: datos.nombre,
        tipo: datos.tipo,
        hash_token: datos.hash_token,
        registrado_por: datos.registrado_por,
      },
      select: seleccionDispositivo,
    });
  }

  async revocar(sucursalId: string, id: string): Promise<DispositivoFila | null> {
    const r = await this.db.dispositivo.updateMany({
      where: { id, sucursal_id: sucursalId },
      data: { estado: 'INACTIVO' },
    });
    return r.count === 0 ? null : this.buscarPorId(sucursalId, id);
  }
}
