import { Module } from '@nestjs/common';
import { ReportesController } from '../controllers/reportes.controller.js';
import { ReportesModel } from '../models/reportes.model.js';
import { ReportesService } from '../services/reportes.service.js';

/** Reportes de ventas, mesas, productos y turnos. */
@Module({
  controllers: [ReportesController],
  providers: [ReportesService, ReportesModel],
})
export class ReportesModule {}