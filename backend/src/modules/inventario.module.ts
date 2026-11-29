import { Module } from '@nestjs/common';
import { InventarioController } from '../controllers/inventario.controller.js';
import { InventarioModel } from '../models/inventario.model.js';
import { InventarioService } from '../services/inventario.service.js';

/** Ajustes de stock y conteo físico. */
@Module({
  controllers: [InventarioController],
  providers: [InventarioService, InventarioModel],
})
export class InventarioModule {}
