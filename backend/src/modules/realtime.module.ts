import { Global, Module } from '@nestjs/common';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { AuthModule } from './auth.module.js';

@Global()
@Module({
  imports: [AuthModule],
  providers: [EventosGateway],
  exports: [EventosGateway],
})
export class RealtimeModule {}
