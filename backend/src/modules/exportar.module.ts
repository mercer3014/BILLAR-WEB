import { Module } from '@nestjs/common';
import { ExportarController } from '../controllers/exportar.controller.js';
import { ComprasModel } from '../models/compras.model.js';
import { ExportarModel } from '../models/exportar.model.js';
import { ProveedoresModel } from '../models/proveedores.model.js';
import { ExportarService } from '../services/exportar.service.js';

/** Exportación a Excel (.xlsx) de catálogo, clientes, bitácora e inventario. */
@Module({
  controllers: [ExportarController],
  providers: [ExportarService, ExportarModel, ComprasModel, ProveedoresModel],
})
export class ExportarModule {}