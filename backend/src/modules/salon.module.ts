import { Module } from '@nestjs/common';
import { SalonController } from '../controllers/salon.controller.js';
import { SalonModel } from '../models/salon.model.js';
import { SalonService } from '../services/salon.service.js';

@Module({
  controllers: [SalonController],
  providers: [SalonService, SalonModel],
  exports: [SalonService],
})
export class SalonModule {}
