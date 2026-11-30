import { Module } from '@nestjs/common';
import { AlertasController } from '../controllers/alertas.controller.js';
import { PanelController } from '../controllers/panel.controller.js';
import { AlertasModel } from '../models/alertas.model.js';
import { AlertasService } from '../services/alertas.service.js';
import { CuentasModule } from './cuentas.module.js';
import { ProductosModule } from './productos.module.js';
import { ReservasModule } from './reservas.module.js';
import { SalonModule } from './salon.module.js';

/** Alertas de plata quieta y panel del dueño. Reutiliza salón, pagos, stock y reservas. */
@Module({
  imports: [SalonModule, CuentasModule, ProductosModule, ReservasModule],
  controllers: [AlertasController, PanelController],
  providers: [AlertasService, AlertasModel],
})
export class AlertasModule {}
