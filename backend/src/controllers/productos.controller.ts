import { Controller, Get, Query } from '@nestjs/common';
import { buscarProductosSchema, type BuscarProductos } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ProductosService } from '../services/productos.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: catálogo activo de la sucursal de la sesión. */
@Controller('productos')
export class ProductosController {
  constructor(private readonly productos: ProductosService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(buscarProductosSchema)) q: BuscarProductos) {
    return this.productos.listar(ctx, q);
  }
}
