import { Module } from '@nestjs/common';
import { ProductosController } from '../controllers/productos.controller.js';
import { ProductosModel } from '../models/productos.model.js';
import { ProductosService } from '../services/productos.service.js';

/** Catálogo: venta, ficha, categorías y kardex. */
@Module({
  controllers: [ProductosController],
  providers: [ProductosService, ProductosModel],
  exports: [ProductosService],
})
export class ProductosModule {}
