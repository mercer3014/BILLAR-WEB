import { Module } from '@nestjs/common';
import { MetodosPagoController } from '../controllers/metodos-pago.controller.js';
import { MetodosPagoModel } from '../models/metodos-pago.model.js';
import { MetodosPagoService } from '../services/metodos-pago.service.js';

@Module({
  controllers: [MetodosPagoController],
  providers: [MetodosPagoService, MetodosPagoModel],
})
export class MetodosPagoModule {}
