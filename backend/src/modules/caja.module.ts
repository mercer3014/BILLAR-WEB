import { Module } from '@nestjs/common';
import { CajaController } from '../controllers/caja.controller.js';
import { CajaModel } from '../models/caja.model.js';
import { ArqueosService } from '../services/arqueos.service.js';
import { CajaService } from '../services/caja.service.js';

/** Caja: turno, movimientos de efectivo, arqueo, cierre y reportes X/Z. */
@Module({
  controllers: [CajaController],
  providers: [CajaService, ArqueosService, CajaModel],
})
export class CajaModule {}
