import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  actualizarProductoSchema,
  buscarFichasSchema,
  buscarProductosSchema,
  crearProductoSchema,
  eliminarProductoSchema,
  guardarCategoriaSchema,
  marcarCategoriaBarraSchema,
  kardexQuerySchema,
  type ActualizarProducto,
  type BuscarFichas,
  type BuscarProductos,
  type CrearProducto,
  type EliminarProducto,
  type GuardarCategoria,
  type MarcarCategoriaBarra,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ProductosService } from '../services/productos.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: catálogo de venta y ficha de productos. */
@Controller('productos')
export class ProductosController {
  constructor(private readonly productos: ProductosService) {}

  @Get()
  listar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(buscarProductosSchema)) q: BuscarProductos) {
    return this.productos.listar(ctx, q);
  }

  @Get('fichas')
  fichas(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(buscarFichasSchema)) q: BuscarFichas) {
    return this.productos.listarFichas(ctx, q);
  }

  @Get('alertas')
  alertas(@Contexto() ctx: ContextoSolicitud) {
    return this.productos.listarAlertas(ctx);
  }

  @Get('categorias')
  categorias(@Contexto() ctx: ContextoSolicitud) {
    return this.productos.listarCategorias(ctx);
  }

  @Get('unidades')
  unidades() {
    return this.productos.listarUnidades();
  }

  @Requiere('productos.editar')
  @Post('categorias')
  crearCategoria(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(guardarCategoriaSchema)) d: GuardarCategoria) {
    return this.productos.crearCategoria(ctx, d);
  }

  @Requiere('productos.editar')
  @Patch('categorias/:id')
  actualizarCategoria(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(guardarCategoriaSchema)) d: GuardarCategoria,
  ) {
    return this.productos.actualizarCategoria(ctx, id, d);
  }

  @Requiere('productos.editar')
  @Delete('categorias/:id')
  eliminarCategoria(@Contexto() ctx: ContextoSolicitud, @Param('id', ParseUUIDPipe) id: string) {
    return this.productos.eliminarCategoria(ctx, id);
  }

  @Requiere('productos.editar')
  @Post('categorias/:id/va-a-barra')
  marcarCategoriaVaABarra(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(marcarCategoriaBarraSchema)) d: MarcarCategoriaBarra,
  ) {
    return this.productos.marcarCategoriaVaABarra(ctx, id, d);
  }

  @Requiere('productos.editar')
  @Post()
  crear(@Contexto() ctx: ContextoSolicitud, @Body(new ValidacionZod(crearProductoSchema)) d: CrearProducto) {
    return this.productos.crear(ctx, d);
  }

  @Requiere('productos.editar')
  @Patch(':id')
  actualizar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(actualizarProductoSchema)) d: ActualizarProducto,
  ) {
    return this.productos.actualizar(ctx, id, d);
  }

  @Requiere('productos.editar')
  @Post(':id/eliminar')
  eliminar(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ValidacionZod(eliminarProductoSchema)) d: EliminarProducto,
  ) {
    return this.productos.eliminar(ctx, id, d.version);
  }

  @Get(':id/kardex')
  kardex(
    @Contexto() ctx: ContextoSolicitud,
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ValidacionZod(kardexQuerySchema)) q: { limite?: number },
  ) {
    return this.productos.kardex(ctx, id, q.limite ?? 100);
  }
}
