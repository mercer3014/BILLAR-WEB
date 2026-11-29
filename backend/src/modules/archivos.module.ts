import { Module } from '@nestjs/common';
import { ArchivosController } from '../controllers/archivos.controller.js';
import { ArchivosModel } from '../models/archivos.model.js';
import { ArchivosService } from '../services/archivos.service.js';

@Module({
  controllers: [ArchivosController],
  providers: [ArchivosService, ArchivosModel],
  exports: [ArchivosService, ArchivosModel],
})
export class ArchivosModule {}