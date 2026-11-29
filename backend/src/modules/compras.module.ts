import { Module } from '@nestjs/common';
import { ComprasController } from '../controllers/compras.controller.js';
import { ComprasModel } from '../models/compras.model.js';
import { ComprasService } from '../services/compras.service.js';

/** Compras a proveedores: entrada de stock y anulación. */
@Module({
  controllers: [ComprasController],
  providers: [ComprasService, ComprasModel],
})
export class ComprasModule {}
