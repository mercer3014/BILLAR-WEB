import { Global, Module } from '@nestjs/common';
import { BitacoraModel } from '../models/bitacora.model.js';
import { BitacoraService } from '../services/bitacora.service.js';

@Global()
@Module({
  providers: [BitacoraModel, BitacoraService],
  exports: [BitacoraService, BitacoraModel],
})
export class BitacoraModule {}
