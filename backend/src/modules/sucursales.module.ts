import { Module } from '@nestjs/common';
import { SucursalesController } from '../controllers/sucursales.controller.js';
import { SucursalesModel } from '../models/sucursales.model.js';
import { SucursalesService } from '../services/sucursales.service.js';

@Module({
  controllers: [SucursalesController],
  providers: [SucursalesService, SucursalesModel],
})
export class SucursalesModule {}
