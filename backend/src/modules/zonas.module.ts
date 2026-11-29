import { Module } from '@nestjs/common';
import { TiposMesaController, ZonasController } from '../controllers/zonas.controller.js';
import { ZonasModel } from '../models/zonas.model.js';
import { ZonasService } from '../services/zonas.service.js';

@Module({
  controllers: [ZonasController, TiposMesaController],
  providers: [ZonasService, ZonasModel],
})
export class ZonasModule {}
