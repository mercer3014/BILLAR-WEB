import { Module } from '@nestjs/common';
import { TarifasController } from '../controllers/tarifas.controller.js';
import { TarifasModel } from '../models/tarifas.model.js';
import { TarifasService } from '../services/tarifas.service.js';

@Module({
  controllers: [TarifasController],
  providers: [TarifasService, TarifasModel],
})
export class TarifasModule {}
