import { SetMetadata } from '@nestjs/common';

export const CLAVE_PUBLICO = 'taco:auth:publico';

/** Marca una ruta o controlador como accesible sin sesión iniciada. */
export const Publico = () => SetMetadata(CLAVE_PUBLICO, true);
