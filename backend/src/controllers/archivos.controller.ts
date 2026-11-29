import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { FileInterceptor } from '@nestjs/platform-express';
import { listarArchivosSchema, usoArchivoSchema, type ListarArchivos } from '@taco/shared';
import type { Response } from 'express';
import { createReadStream } from 'node:fs';
import { promisify } from 'node:util';
import { pipeline } from 'node:stream';
import { Contexto } from '../decorators/contexto.decorator.js';
import { RequiereUno } from '../decorators/requiere-uno.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ArchivosService } from '../services/archivos.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

const pipe = promisify(pipeline);

/** Sin `storage` explícito: multer usa memoria por defecto. */
const opcionesMulter = {
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
};

type ArchivoSubidoMulter = {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
};

/** CAPA CONTROLLER: subida y entrega de imágenes (multipart en POST). */
@Controller('archivos')
export class ArchivosController {
  constructor(private readonly archivos: ArchivosService) {}

  /** El permiso concreto lo valida el service según `uso`. */
  @RequiereUno('productos.editar', 'mesas.editar', 'configuracion.editar')
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Post()
  @HttpCode(201)
  @UseInterceptors(FileInterceptor('archivo', opcionesMulter))
  subir(
    @Contexto() ctx: ContextoSolicitud,
    @UploadedFile() archivo: ArchivoSubidoMulter | undefined,
    @Query('uso', new ValidacionZod(usoArchivoSchema)) uso: ListarArchivos['uso'],
  ) {
    return this.archivos.subir(ctx, uso, archivoToEntrada(archivo));
  }

  @RequiereUno('productos.editar', 'mesas.editar', 'configuracion.editar')
  @Get()
  listar(
    @Contexto() ctx: ContextoSolicitud,
    @Query(new ValidacionZod(listarArchivosSchema)) q: ListarArchivos,
  ) {
    return this.archivos.listar(ctx, q);
  }

  @Get(':id')
  async servir(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const { rutaAbsoluta, tipoMime, cache } = await this.archivos.servir(ctx, id);
    res.setHeader('Content-Type', tipoMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', cache);
    await pipe(createReadStream(rutaAbsoluta), res);
  }
}

function archivoToEntrada(archivo: ArchivoSubidoMulter | undefined) {
  if (!archivo) return undefined;
  return {
    buffer: archivo.buffer,
    mimetype: archivo.mimetype,
    size: archivo.size,
    originalname: archivo.originalname,
  };
}