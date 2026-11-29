import { Module } from '@nestjs/common';
import { UsuariosController } from '../controllers/usuarios.controller.js';
import { UsuariosModel } from '../models/usuarios.model.js';
import { UsuariosService } from '../services/usuarios.service.js';

@Module({
  controllers: [UsuariosController],
  providers: [UsuariosModel, UsuariosService],
  exports: [UsuariosService],
})
export class UsuariosModule {}
