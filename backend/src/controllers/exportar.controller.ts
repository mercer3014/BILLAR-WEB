import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  exportarBitacoraSchema,
  exportarClientesSchema,
  exportarKardexSchema,
  exportarMermasSchema,
  exportarProductosSchema,
  type ExportarBitacora,
  type ExportarClientes,
  type ExportarKardex,
  type ExportarMermas,
  type ExportarProductos,
} from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { RequiereUno } from '../decorators/requiere-uno.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ExportarService } from '../services/exportar.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

@Controller('exportar')
export class ExportarController {
  constructor(private readonly exportar: ExportarService) {}

  @RequiereUno('productos.editar', 'inventario.ajustar')
  @Get('productos.xlsx')
  async productos(
    @Contexto() ctx: ContextoSolicitud,
    @Query(new ValidacionZod(exportarProductosSchema)) q: ExportarProductos,
    @Res() res: Response,
  ) {
    const archivo = await this.exportar.productos(ctx, q);
    this.enviar(res, archivo);
  }

  @Requiere('clientes.editar')
  @Get('clientes.xlsx')
  async clientes(
    @Contexto() ctx: ContextoSolicitud,
    @Query(new ValidacionZod(exportarClientesSchema)) q: ExportarClientes,
    @Res() res: Response,
  ) {
    const archivo = await this.exportar.clientes(ctx, q);
    this.enviar(res, archivo);
  }

  @Requiere('bitacora.ver')
  @Get('bitacora.xlsx')
  async bitacora(
    @Contexto() ctx: ContextoSolicitud,
    @Query(new ValidacionZod(exportarBitacoraSchema)) q: ExportarBitacora,
    @Res() res: Response,
  ) {
    const archivo = await this.exportar.bitacora(ctx, q);
    this.enviar(res, archivo);
  }

  @Requiere('proveedores.editar')
  @Get('proveedores.xlsx')
  async proveedores(@Contexto() ctx: ContextoSolicitud, @Res() res: Response) {
    const archivo = await this.exportar.proveedores(ctx);
    this.enviar(res, archivo);
  }

  @Requiere('compras.registrar')
  @Get('compras.xlsx')
  async compras(@Contexto() ctx: ContextoSolicitud, @Res() res: Response) {
    const archivo = await this.exportar.compras(ctx);
    this.enviar(res, archivo);
  }

  @RequiereUno('productos.editar', 'inventario.ajustar')
  @Get('kardex.xlsx')
  async kardex(
    @Contexto() ctx: ContextoSolicitud,
    @Query(new ValidacionZod(exportarKardexSchema)) q: ExportarKardex,
    @Res() res: Response,
  ) {
    const archivo = await this.exportar.kardex(ctx, q);
    this.enviar(res, archivo);
  }

  @RequiereUno('reportes.ver', 'inventario.ajustar', 'inventario.merma')
  @Get('mermas.xlsx')
  async mermas(
    @Contexto() ctx: ContextoSolicitud,
    @Query(new ValidacionZod(exportarMermasSchema)) q: ExportarMermas,
    @Res() res: Response,
  ) {
    const archivo = await this.exportar.mermas(ctx, q);
    this.enviar(res, archivo);
  }

  private enviar(res: Response, archivo: { buffer: Buffer; nombre: string; tipo: string }): void {
    res.setHeader('Content-Type', archivo.tipo);
    res.setHeader('Content-Disposition', `attachment; filename="${archivo.nombre}"`);
    res.send(archivo.buffer);
  }
}