import { Module } from '@nestjs/common';
import { CuentasController } from '../controllers/cuentas.controller.js';
import { SesionesMesaController } from '../controllers/sesiones-mesa.controller.js';
import { CuentasModel } from '../models/cuentas.model.js';
import { CobrosService } from '../services/cobros.service.js';
import { CuentasService } from '../services/cuentas.service.js';
import { SesionesMesaService } from '../services/sesiones-mesa.service.js';

/** Flujo de mesa: abrir, consumo, pausas y cobro. */
@Module({
  controllers: [CuentasController, SesionesMesaController],
  providers: [CuentasService, SesionesMesaService, CobrosService, CuentasModel],
})
export class CuentasModule {}
