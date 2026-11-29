import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { MetodoIngreso } from '../../../generated/prisma/client.js';

export interface DatosIntentoIngreso {
  usuario_id?: string | null;
  sucursal_id?: string | null;
  identificador: string;
  metodo: MetodoIngreso;
  exitoso: boolean;
  motivo?: string | null;
  ip?: string | null;
  agente_usuario?: string | null;
}

/**
 * CAPA MODEL: registro inmutable de cada intento de ingreso (éxito o fallo).
 */
@Injectable()
export class IntentosModel {
  constructor(private readonly db: PrismaService) {}

  async registrar(datos: DatosIntentoIngreso): Promise<void> {
    await this.db.intentoIngreso.create({
      data: {
        usuario_id: datos.usuario_id ?? null,
        sucursal_id: datos.sucursal_id ?? null,
        identificador: datos.identificador.slice(0, 160),
        metodo: datos.metodo,
        exitoso: datos.exitoso,
        motivo: datos.motivo?.slice(0, 80) ?? null,
        ip: datos.ip?.slice(0, 45) ?? null,
        agente_usuario: datos.agente_usuario?.slice(0, 300) ?? null,
      },
    });
  }
}
