import { Injectable } from '@nestjs/common';
import { METODOS_PAGO_NO_DISPONIBLES, type MetodoPagoDisponible } from '@taco/shared';
import { MetodosPagoModel } from '../models/metodos-pago.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA SERVICE: métodos de pago de la organización de la sesión. */
@Injectable()
export class MetodosPagoService {
  constructor(private readonly metodos: MetodosPagoModel) {}

  async listar(ctx: ContextoSolicitud): Promise<MetodoPagoDisponible[]> {
    const filas = await this.metodos.listarActivos(ctx.organizacionId);
    return filas.map((m) => ({
      id: m.id,
      codigo: m.codigo,
      nombre: m.nombre,
      afectaEfectivo: m.afecta_efectivo,
      requiereReferencia: m.requiere_referencia,
      disponibleAlCobrar: !METODOS_PAGO_NO_DISPONIBLES.includes(m.codigo),
    }));
  }
}
