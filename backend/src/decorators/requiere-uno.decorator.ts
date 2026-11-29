import { SetMetadata } from '@nestjs/common';

export const CLAVE_PERMISO_UNO_DE = 'taco:auth:requiere-uno';

/** Pasa si el usuario tiene al menos uno de los permisos listados (además del propietario). */
export const RequiereUno = (...codigos: string[]) => SetMetadata(CLAVE_PERMISO_UNO_DE, codigos);