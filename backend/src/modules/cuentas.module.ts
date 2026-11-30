import { Module } from '@nestjs/common';
import { ComprobantesController } from '../controllers/comprobantes.controller.js';
import { CuentasController } from '../controllers/cuentas.controller.js';
import { PagosController } from '../controllers/pagos.controller.js';
import { SesionesMesaController } from '../controllers/sesiones-mesa.controller.js';
import { ComprobantesModel } from '../models/comprobantes.model.js';
import { CuentasModel } from '../models/cuentas.model.js';
import { CobrosService } from '../services/cobros.service.js';
import { ComprobantesService } from '../services/comprobantes.service.js';
import { CuentasService } from '../services/cuentas.service.js';
import { PagosService } from '../services/pagos.service.js';
import { SesionesMesaService } from '../services/sesiones-mesa.service.js';

/** Flujo de mesa: abrir, consumo, pausas, cobro, verificación de pagos y ticket. */
@Module({
  controllers: [CuentasController, SesionesMesaController, PagosController, ComprobantesController],
  providers: [
    CuentasService,
    SesionesMesaService,
    CobrosService,
    PagosService,
    ComprobantesService,
    CuentasModel,
    ComprobantesModel,
  ],
  exports: [CuentasService, PagosService],
})
export class CuentasModule {}
