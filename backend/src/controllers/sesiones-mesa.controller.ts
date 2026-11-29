import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import {
  abrirMesaSchema,
  extenderTiempoSchema,
  traspasarSesionSchema,
  type AbrirMesa,
  type ExtenderTiempo,
  type TraspasarSesion,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ContenidoJsonGuard } from '../guards/contenido-json.guard.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { SesionesMesaService } from '../services/sesiones-mesa.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: abrir mesas y traspasar, pausar o reanudar sus partidas. */
@Controller()
export class SesionesMesaController {
  constructor(private readonly sesiones: SesionesMesaService) {}

  @Requiere('mesas.abrir')
  @Post('mesas/:id/abrir')
  abrir(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(abrirMesaSchema)) d: AbrirMesa,
  ) {
    return this.sesiones.abrir(ctx, id, d);
  }

  @Requiere('mesas.abrir')
  @Post('sesiones-mesa/:id/traspasar')
  @HttpCode(200)
  traspasar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(traspasarSesionSchema)) d: TraspasarSesion,
  ) {
    return this.sesiones.traspasar(ctx, id, d);
  }

  @Requiere('mesas.abrir')
  @UseGuards(ContenidoJsonGuard)
  @Post('sesiones-mesa/:id/pausar')
  @HttpCode(200)
  pausar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.sesiones.pausar(ctx, id);
  }

  @Requiere('mesas.abrir')
  @UseGuards(ContenidoJsonGuard)
  @Post('sesiones-mesa/:id/reanudar')
  @HttpCode(200)
  reanudar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.sesiones.reanudar(ctx, id);
  }

  @Requiere('mesas.abrir')
  @Post('sesiones-mesa/:id/extender-tiempo')
  @HttpCode(200)
  extenderTiempo(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(extenderTiempoSchema)) d: ExtenderTiempo,
  ) {
    return this.sesiones.extenderTiempo(ctx, id, d);
  }
}
