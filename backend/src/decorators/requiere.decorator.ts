import { SetMetadata } from '@nestjs/common';

export const CLAVE_PERMISO_REQUERIDO = 'taco:auth:requiere';

/** Exige el permiso indicado (ej.: @Requiere('mesas.editar')) para ejecutar la ruta. */
export const Requiere = (codigo: string) => SetMetadata(CLAVE_PERMISO_REQUERIDO, codigo);
