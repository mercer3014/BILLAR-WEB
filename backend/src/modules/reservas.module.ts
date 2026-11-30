import { Module } from '@nestjs/common';
import { ReservasController } from '../controllers/reservas.controller.js';
import { ReservasModel } from '../models/reservas.model.js';
import { ReservasService } from '../services/reservas.service.js';

@Module({
  controllers: [ReservasController],
  providers: [ReservasService, ReservasModel],
  exports: [ReservasService],
})
export class ReservasModule {}
