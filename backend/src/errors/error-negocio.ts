import { HttpStatus } from '@nestjs/common';

/**
 * Error esperado de una regla de negocio (ej. "La mesa ya está ocupada").
 * El mensaje es corto y se muestra tal cual al usuario en un diálogo centrado.
 */
export class ErrorNegocio extends Error {
  constructor(
    public readonly codigo: string,
    mensaje: string,
    public readonly estadoHttp: HttpStatus = HttpStatus.UNPROCESSABLE_ENTITY,
    /** Listas que acompañan al mensaje, p. ej. las cuentas que impiden cerrar la caja */
    public readonly detalles?: Record<string, string[]>,
  ) {
    super(mensaje);
  }
}

export class NoEncontrado extends ErrorNegocio {
  constructor(entidad: string) {
    super('NO_ENCONTRADO', `${entidad} no existe o no pertenece a esta sucursal.`, HttpStatus.NOT_FOUND);
  }
}

export class ConflictoVersion extends ErrorNegocio {
  constructor() {
    super('CONFLICTO_VERSION', 'Otro usuario modificó este registro. Se actualizaron los datos; revisa y vuelve a intentar.', HttpStatus.CONFLICT);
  }
}
