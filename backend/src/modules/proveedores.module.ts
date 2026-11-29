import { Module } from '@nestjs/common';
import { ProveedoresController } from '../controllers/proveedores.controller.js';
import { ProveedoresModel } from '../models/proveedores.model.js';
import { ProveedoresService } from '../services/proveedores.service.js';

/** Ficha de proveedores de la sucursal. */
@Module({
  controllers: [ProveedoresController],
  providers: [ProveedoresService, ProveedoresModel],
})
export class ProveedoresModule {}
