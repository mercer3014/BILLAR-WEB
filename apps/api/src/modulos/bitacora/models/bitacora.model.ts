import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';

export interface DatosRegistroBitacora {
  organizacion_id: string;
  sucursal_id?: string | null;
  usuario_id?: string | null;
  sesion_id?: string | null;
  dispositivo_id?: string | null;
  modulo: string;
  accion: string;
  entidad?: string | null;
  entidad_id?: string | null;
  descripcion?: string | null;
  datos_antes?: Prisma.InputJsonValue | null;
  datos_despues?: Prisma.InputJsonValue | null;
  ip?: string | null;
  agente_usuario?: string | null;
}

/** Capa de datos de la bitácora: solo inserta y consulta (nunca modifica ni borra). */
@Injectable()
export class BitacoraModel {
  constructor(private readonly db: PrismaService) {}

  async insertar(d: DatosRegistroBitacora): Promise<void> {
    await this.db.bitacora.create({
      data: {
        ...d,
        datos_antes: d.datos_antes ?? undefined,
        datos_despues: d.datos_despues ?? undefined,
      },
    });
  }
}
