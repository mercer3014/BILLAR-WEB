import { SetMetadata } from '@nestjs/common';

export const CLAVE_PERMITE_CLAVE_PENDIENTE = 'taco:auth:permite-clave-pendiente';

/** Rutas que siguen disponibles mientras el usuario tenga que cambiar su contraseña (`auth/*`). */
export const PermiteClavePendiente = () => SetMetadata(CLAVE_PERMITE_CLAVE_PENDIENTE, true);
