import { Injectable } from '@nestjs/common';
import type { BuscarClientes, ClienteCredito } from '@taco/shared';
import { Prisma } from '../generated/prisma/client.js';
import { ClientesModel } from '../models/clientes.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA SERVICE: clientes con su crédito. */
@Injectable()
export class ClientesService {
  constructor(private readonly clientes: ClientesModel) {}

  async buscar(ctx: ContextoSolicitud, d: BuscarClientes): Promise<ClienteCredito[]> {
    const filas = await this.clientes.buscar(ctx.sucursalId, d.buscar || undefined);
    return filas.map((c) => {
      const deuda = c.cuentas.reduce((suma, cuenta) => suma.plus(cuenta.saldo), new Prisma.Decimal(0));
      return {
        id: c.id,
        nombre: c.nombre,
        telefono: c.telefono,
        documento: c.numero_documento
          ? [c.numero_documento, c.complemento].filter(Boolean).join('-')
          : null,
        limiteCredito: Number(c.limite_credito),
        saldoPendiente: Number(deuda),
        disponible: Number(Prisma.Decimal.max(0, c.limite_credito.minus(deuda))),
      };
    });
  }
}
