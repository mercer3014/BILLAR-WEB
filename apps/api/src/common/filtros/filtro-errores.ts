import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { ErrorApi } from '@taco/shared';
import { ErrorNegocio } from '../errores/error-negocio.js';

/**
 * Convierte cualquier error en el formato estándar { codigo, mensaje, detalles }.
 * Nunca envía al cliente trazas, rutas de archivos ni SQL (el sistema actual del
 * cliente mostraba "Notice: Undefined variable ... insumos2.php").
 */
@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  catch(error: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (error instanceof ErrorNegocio) {
      res.status(error.estadoHttp).json({ codigo: error.codigo, mensaje: error.message } satisfies ErrorApi);
      return;
    }

    if (error instanceof HttpException) {
      const estado = error.getStatus();
      const cuerpo = error.getResponse();
      if (typeof cuerpo === 'object' && cuerpo && 'codigo' in cuerpo) {
        res.status(estado).json(cuerpo);
        return;
      }
      res.status(estado).json({ codigo: `HTTP_${estado}`, mensaje: mensajePorEstado(estado) } satisfies ErrorApi);
      return;
    }

    this.log.error(error instanceof Error ? error.stack : String(error));
    res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado. Intenta de nuevo.' } satisfies ErrorApi);
  }
}

function mensajePorEstado(estado: number): string {
  switch (estado) {
    case 400: return 'Datos inválidos.';
    case 401: return 'Tu sesión terminó. Vuelve a ingresar.';
    case 403: return 'No tienes permiso para esta acción.';
    case 404: return 'No encontrado.';
    case 429: return 'Demasiados intentos. Espera un momento.';
    default: return 'No se pudo completar la acción.';
  }
}
