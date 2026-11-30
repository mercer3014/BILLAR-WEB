import { Module } from '@nestjs/common';
import { BarraController } from '../controllers/barra.controller.js';
import { BarraModel } from '../models/barra.model.js';
import { BarraService } from '../services/barra.service.js';

/** Pantalla de comandas a barra en tiempo real. */
@Module({
  controllers: [BarraController],
  providers: [BarraService, BarraModel],
})
export class BarraModule {}