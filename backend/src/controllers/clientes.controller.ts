import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  actualizarClienteSchema,
  buscarClientesSchema,
  cobrarFiadoSchema,
  crearClienteSchema,
  type ActualizarCliente,
  type BuscarClientes,
  type CobrarFiado,
  type CrearCliente,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ClientesService } from '../services/clientes.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { claveDeCobro } from './cuentas.controller.js';

/** CAPA CONTROLLER: clientes, estado de cuenta y cobro de fiado. */
@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientes: ClientesService) {}

  /** Teléfonos y deudas: solo para quien puede fiar */
  @Requiere('cuentas.fiar')
  @Get()
  buscar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(buscarClientesSchema)) d: BuscarClientes) {
    return this.clientes.buscar(ctx, d);
  }

  @Requiere('cuentas.fiar')
  @Get(':id')
  obtener(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.clientes.obtener(ctx, id);
  }

  @Requiere('clientes.editar')
  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearClienteSchema)) d: CrearCliente) {
    return this.clientes.crear(ctx, d);
  }

  @Requiere('clientes.editar')
  @Patch(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(actualizarClienteSchema)) d: ActualizarCliente,
  ) {
    return this.clientes.actualizar(ctx, id, d);
  }

  @Requiere('clientes.editar')
  @Delete(':id')
  @HttpCode(204)
  eliminar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.clientes.eliminar(ctx, id);
  }

  @Requiere('cuentas.cobrar')
  @Post(':id/cobrar-fiado')
  @HttpCode(200)
  cobrarFiado(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') cabecera: string | undefined,
    @Body(new ValidacionZod(cobrarFiadoSchema)) d: CobrarFiado,
  ) {
    return this.clientes.cobrarFiado(ctx, id, d, claveDeCobro(cabecera, d.claveIdempotencia));
  }
}
