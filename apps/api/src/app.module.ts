import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { validarEntorno } from './config/entorno.js';
import { DatabaseModule } from './database/database.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { AuthModule } from './modulos/auth/auth.module.js';
import { BitacoraModule } from './modulos/bitacora/bitacora.module.js';
import { MesasModule } from './modulos/mesas/mesas.module.js';
import { SaludController } from './salud.controller.js';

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
