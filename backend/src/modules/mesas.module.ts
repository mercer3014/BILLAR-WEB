import { Module } from '@nestjs/common';
import { MesasController } from '../controllers/mesas.controller.js';
import { MesasModel } from '../models/mesas.model.js';
import { MesasService } from '../services/mesas.service.js';

@Module({
  controllers: [MesasController],
  providers: [MesasService, MesasModel],
  exports: [MesasService],
})
export class MesasModule {}
