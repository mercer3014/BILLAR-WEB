import { Module } from '@nestjs/common';
import { BitacoraController } from '../controllers/bitacora.controller.js';
import { SucursalesModel } from '../models/sucursales.model.js';
import { BitacoraConsultaService } from '../services/bitacora-consulta.service.js';

@Module({
  controllers: [BitacoraController],
  providers: [BitacoraConsultaService, SucursalesModel],
})
export class BitacoraConsultaModule {}