import { Module } from '@nestjs/common';
import { VentasController } from '../controllers/ventas.controller.js';
import { VentasModel } from '../models/ventas.model.js';
import { SalonModel } from '../models/salon.model.js';
import { VentasService } from '../services/ventas.service.js';
import { BitacoraModule } from './bitacora.module.js';
import { CuentasModule } from './cuentas.module.js';
import { RealtimeModule } from './realtime.module.js';

/** Ventas de mostrador sin mesa. */
@Module({
  imports: [CuentasModule, BitacoraModule, RealtimeModule],
  controllers: [VentasController],
  providers: [VentasService, VentasModel, SalonModel],
})
export class VentasModule {}