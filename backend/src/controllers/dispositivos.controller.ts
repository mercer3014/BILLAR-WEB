import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { nombreCosaSchema } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import {
  DispositivosService,
  type DispositivoRespuesta,
  type EntradaRegistrarDispositivo,
} from '../services/dispositivos.service.js';
import { COOKIE_DISPOSITIVO } from '../services/sesiones.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** Esquema estricto para registrar un dispositivo (rechaza campos desconocidos). */
export const crearDispositivoSchema = z.strictObject({
  nombre: nombreCosaSchema.pipe(z.string().max(80, 'Máximo 80 caracteres')),
  tipo: z.enum(['CAJA', 'TABLET', 'TELEFONO', 'PANTALLA', 'OTRO']),
});

/**
 * CAPA CONTROLLER: gestión de dispositivos confiables de la sucursal.
 * Todas las rutas exigen el permiso `dispositivos.gestionar` (el propietario pasa siempre).
 */
@Requiere('dispositivos.gestionar')
@Controller('dispositivos')
export class DispositivosController {
  constructor(private readonly dispositivos: DispositivosService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud): Promise<DispositivoRespuesta[]> {
    return this.dispositivos.listar(ctx);
  }

  @Post()
  async registrar(
    @Contexto() ctx: ContextoSolicitud,
    @Body(new ValidacionZod(crearDispositivoSchema)) datos: EntradaRegistrarDispositivo,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DispositivoRespuesta> {
    const { dispositivo, token } = await this.dispositivos.registrar(ctx, datos);
    res.cookie(COOKIE_DISPOSITIVO, token, this.dispositivos.opcionesCookieDispositivo());
    return dispositivo;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revocar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.dispositivos.revocar(ctx, id);
  }
}
