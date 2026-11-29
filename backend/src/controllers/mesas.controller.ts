import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import {
  codigoSchema,
  ENTERO_MAXIMO,
  estadoFisicoMesaSchema,
  idSchema,
  nombreCosaSchema,
  textoLibreSchema,
  type ActualizarMesa,
  type CrearMesa,
  type OrdenarMesas,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { MesasService } from '../services/mesas.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

const recorteImagenEstrictoSchema = z.strictObject({
  x: z.number(),
  y: z.number(),
  zoom: z.number().min(1).max(4),
});

const colorInsigniaSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

/** Esquemas estrictos en el borde HTTP (rechazan campos desconocidos y usan validadores de campos.schema.ts). */
export const crearMesaEstrictoSchema = z.strictObject({
  id: idSchema.optional(),
  codigo: codigoSchema.pipe(z.string().max(10, 'Máximo 10 caracteres')),
  nombre: nombreCosaSchema.pipe(z.string().max(60, 'Máximo 60 caracteres')),
  descripcion: textoLibreSchema.pipe(z.string().max(120, 'Máximo 120 caracteres')).nullish(),
  tipoMesaId: idSchema,
  zonaId: idSchema.nullish(),
  tarifaId: idSchema.nullish(),
  capacidad: z.number().int().min(1).max(50).nullish(),
  colorInsignia: colorInsigniaSchema.default('#0B0B0B'),
  imagenId: idSchema.nullish(),
  recorteImagen: recorteImagenEstrictoSchema.nullish(),
});

export const actualizarMesaEstrictoSchema = crearMesaEstrictoSchema
  .omit({ id: true })
  .partial()
  .extend({
    // Sin valor por defecto: un PATCH parcial no debe tocar el color
    colorInsignia: colorInsigniaSchema.optional(),
    estadoFisico: estadoFisicoMesaSchema.optional(),
    version: z.number().int().min(1).max(ENTERO_MAXIMO),
  })
  .strict();

export const ordenarMesasEstrictoSchema = z.strictObject({
  orden: z
    .array(z.strictObject({ id: idSchema, orden: z.number().int().min(0).max(ENTERO_MAXIMO) }))
    .min(1)
    .max(500),
});

/**
 * CAPA CONTROLLER: solo HTTP. Recibe, valida la forma de los datos con Zod estricto,
 * llama al service y responde. Sin lógica de negocio ni acceso a la base.
 */
@Controller('mesas')
export class MesasController {
  constructor(private readonly mesas: MesasService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud) {
    return this.mesas.listar(ctx);
  }

  @Get(':id')
  obtener(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.mesas.obtener(ctx, id);
  }

  @Requiere('mesas.editar')
  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearMesaEstrictoSchema)) d: CrearMesa) {
    return this.mesas.crear(ctx, d);
  }

  /** Cambiar la tarifa exige además `tarifas.editar` (lo comprueba el service). */
  @Requiere('mesas.editar')
  @Patch(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(actualizarMesaEstrictoSchema)) d: ActualizarMesa,
  ) {
    return this.mesas.actualizar(ctx, id, d);
  }

  @Requiere('mesas.editar')
  @Put('orden')
  @HttpCode(204)
  ordenar(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(ordenarMesasEstrictoSchema)) d: OrdenarMesas) {
    return this.mesas.ordenar(ctx, d);
  }

  @Requiere('mesas.editar')
  @Delete(':id')
  @HttpCode(204)
  eliminar(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.mesas.eliminar(ctx, id);
  }
}
