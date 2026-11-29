import { Module } from '@nestjs/common';
import { ClientesController } from '../controllers/clientes.controller.js';
import { ClientesModel } from '../models/clientes.model.js';
import { ClientesService } from '../services/clientes.service.js';

@Module({
  controllers: [ClientesController],
  providers: [ClientesService, ClientesModel],
})
export class ClientesModule {}
