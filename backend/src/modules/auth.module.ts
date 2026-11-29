import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from '../controllers/auth.controller.js';
import { AutenticacionGuard } from '../guards/autenticacion.guard.js';
import { PermisosGuard } from '../guards/permisos.guard.js';
import { IntentosModel } from '../models/intentos.model.js';
import { SesionesModel } from '../models/sesiones.model.js';
import { UsuariosModel } from '../models/usuarios.model.js';
import { AuthService } from '../services/auth.service.js';
import { SesionesService } from '../services/sesiones.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    UsuariosModel,
    SesionesModel,
    IntentosModel,
    SesionesService,
    AuthService,
    { provide: APP_GUARD, useClass: AutenticacionGuard },
    { provide: APP_GUARD, useClass: PermisosGuard },
  ],
  exports: [AuthService, SesionesService],
})
export class AuthModule {}
