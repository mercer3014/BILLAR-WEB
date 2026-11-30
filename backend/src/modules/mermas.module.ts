import { Module } from '@nestjs/common';
import { MermasController } from '../controllers/mermas.controller.js';
import { MermasModel } from '../models/mermas.model.js';
import { MermasService } from '../services/mermas.service.js';

/** Mermas fuera de cuenta (roturas, cortesías, consumo del personal, vencidos y otras). */
@Module({
  controllers: [MermasController],
  providers: [MermasService, MermasModel],
})
export class MermasModule {}
