import { SetMetadata } from '@nestjs/common';

export const CLAVE_PERMITE_ORGANIZACION_INACTIVA = 'taco:auth:permite-organizacion-inactiva';

/** Única excepción al bloqueo de una organización inactiva: poder cerrar la sesión. */
export const PermiteOrganizacionInactiva = () => SetMetadata(CLAVE_PERMITE_ORGANIZACION_INACTIVA, true);
