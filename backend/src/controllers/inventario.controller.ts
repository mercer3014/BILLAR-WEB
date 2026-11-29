import { Body, Controller, Post } from '@nestjs/common';
import { ajusteInventarioSchema, conteoInventarioSchema, type AjusteInventario, type ConteoInventario } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { InventarioService } from '../services/inventario.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: ajustes, mermas y conteo físico. */
@Controller('inventario')
export class InventarioController {
  constructor(private readonly inventario: InventarioService) {}

  @Requiere('inventario.ajustar')
  @Post('ajustes')
  ajustar(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(ajusteInventarioSchema)) d: AjusteInventario) {
    return this.inventario.ajustar(ctx, d);
  }

  @Requiere('inventario.ajustar')
  @Post('conteos')
  contar(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(conteoInventarioSchema)) d: ConteoInventario) {
    return this.inventario.contar(ctx, d);
  }
}
