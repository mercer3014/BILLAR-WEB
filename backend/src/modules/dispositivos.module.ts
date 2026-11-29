import { Module } from '@nestjs/common';
import { DispositivosController } from '../controllers/dispositivos.controller.js';
import { DispositivosModel } from '../models/dispositivos.model.js';
import { DispositivosService } from '../services/dispositivos.service.js';

@Module({
  controllers: [DispositivosController],
  providers: [DispositivosModel, DispositivosService],
  exports: [DispositivosService],
})
export class DispositivosModule {}
