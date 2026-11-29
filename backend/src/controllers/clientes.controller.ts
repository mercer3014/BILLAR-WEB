import { Controller, Get, Query } from '@nestjs/common';
import { buscarClientesSchema, type BuscarClientes } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ClientesService } from '../services/clientes.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: clientes. */
@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientes: ClientesService) {}

  /** Teléfonos y deudas: solo para quien puede fiar */
  @Requiere('cuentas.fiar')
  @Get()
  buscar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(buscarClientesSchema)) d: BuscarClientes) {
    return this.clientes.buscar(ctx, d);
  }
}
