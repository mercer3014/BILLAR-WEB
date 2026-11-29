import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { validarEntorno } from './config/entorno.config.js';
import { DatabaseModule } from './modules/database.module.js';
import { RealtimeModule } from './modules/realtime.module.js';
import { AuthModule } from './modules/auth.module.js';
import { BitacoraModule } from './modules/bitacora.module.js';
import { MesasModule } from './modules/mesas.module.js';
import { SaludController } from './controllers/salud.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarEntorno }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    RealtimeModule,
    BitacoraModule,
    AuthModule,
    MesasModule,
  ],
  controllers: [SaludController],
})
export class AppModule {}
