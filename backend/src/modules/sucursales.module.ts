import { Module } from '@nestjs/common';
import { OrganizacionController, SucursalesController } from '../controllers/sucursales.controller.js';
import { SucursalesModel } from '../models/sucursales.model.js';
import { SucursalesService } from '../services/sucursales.service.js';

@Module({
  controllers: [SucursalesController, OrganizacionController],
  providers: [SucursalesService, SucursalesModel],
})
export class SucursalesModule {}
