import { Module } from '@nestjs/common';
import { RolesController } from '../controllers/roles.controller.js';
import { UsuariosController } from '../controllers/usuarios.controller.js';
import { RolesModel } from '../models/roles.model.js';
import { UsuariosAdminModel } from '../models/usuarios-admin.model.js';
import { UsuariosModel } from '../models/usuarios.model.js';
import { RolesService } from '../services/roles.service.js';
import { UsuariosService } from '../services/usuarios.service.js';
import { AuthModule } from './auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [UsuariosController, RolesController],
  providers: [UsuariosModel, UsuariosAdminModel, RolesModel, UsuariosService, RolesService],
  exports: [UsuariosService],
})
export class UsuariosModule {}