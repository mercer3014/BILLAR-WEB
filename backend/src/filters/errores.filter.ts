import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import type { ErrorApi } from '@taco/shared';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { Prisma } from '../generated/prisma/client.js';
import { esErrorSolapeReserva } from '../services/reservas.service.js';

/**
 * Convierte cualquier error en el formato estándar { codigo, mensaje, detalles }.
 * Nunca envía al cliente trazas, rutas de archivos ni SQL.
 */
@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  catch(error: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (error instanceof ErrorNegocio) {
      res.status(error.estadoHttp).json({
        codigo: error.codigo,
        mensaje: error.message,
        ...(error.detalles ? { detalles: error.detalles } : {}),
      } satisfies ErrorApi);
      return;
    }

    if (error instanceof ThrottlerException) {
      res.status(HttpStatus.TOO_MANY_REQUESTS).json({
        codigo: 'DEMASIADOS_INTENTOS',
        mensaje: 'Demasiados intentos. Espera un momento.',
      } satisfies ErrorApi);
      return;
    }

    const prismaTraducido = traducirErrorPrisma(error);
    if (prismaTraducido) {
      res.status(prismaTraducido.estado).json({
        codigo: prismaTraducido.codigo,
        mensaje: prismaTraducido.mensaje,
      } satisfies ErrorApi);
      return;
    }

    const cuerpoTraducido = traducirErrorCuerpoHttp(error);
    if (cuerpoTraducido) {
      res.status(cuerpoTraducido.estado).json({
        codigo: cuerpoTraducido.codigo,
        mensaje: cuerpoTraducido.mensaje,
      } satisfies ErrorApi);
      return;
    }

    if (error instanceof HttpException) {
      const estado = error.getStatus();
      if (estado === HttpStatus.TOO_MANY_REQUESTS) {
        res.status(estado).json({
          codigo: 'DEMASIADOS_INTENTOS',
          mensaje: 'Demasiados intentos. Espera un momento.',
        } satisfies ErrorApi);
        return;
      }
      const cuerpo = error.getResponse();
      if (typeof cuerpo === 'object' && cuerpo && 'codigo' in cuerpo) {
        res.status(estado).json(cuerpo);
        return;
      }
      // ParseUUIDPipe: un id mal formado se explica en vez de un «Datos inválidos» genérico
      if (estado === 400 && /uuid/i.test(JSON.stringify(cuerpo))) {
        res.status(estado).json({ codigo: 'ID_INVALIDO', mensaje: 'El identificador no es válido.' } satisfies ErrorApi);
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

function traducirErrorPrisma(error: unknown): { estado: number; codigo: string; mensaje: string } | null {
  if (esErrorSolapeReserva(error)) {
    return {
      estado: HttpStatus.CONFLICT,
      codigo: 'RESERVA_SOLAPADA',
      mensaje: 'Ya existe una reserva para esa mesa en ese horario. Elige otra hora o mesa.',
    };
  }
  const codigoPrisma = extraerCodigoPrisma(error);
  if (!codigoPrisma) return null;

  switch (codigoPrisma) {
    case 'P2002':
      return {
        estado: HttpStatus.CONFLICT,
        codigo: 'REGISTRO_DUPLICADO',
        mensaje: 'Ya existe un registro con esos datos.',
      };
    case 'P2003':
      return {
        estado: HttpStatus.UNPROCESSABLE_ENTITY,
        codigo: 'REFERENCIA_INVALIDA',
        mensaje: 'La referencia indicada no existe o no es válida.',
      };
    case 'P2025':
      return {
        estado: HttpStatus.NOT_FOUND,
        codigo: 'NO_ENCONTRADO',
        mensaje: 'El registro solicitado no existe.',
      };
    default:
      return null;
  }
}

function extraerCodigoPrisma(error: unknown): string | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string' &&
    /^P2\d{3}$/.test((error as { code: string }).code) &&
    'clientVersion' in error
  ) {
    return (error as { code: string }).code;
  }
  return null;
}

function traducirErrorCuerpoHttp(error: unknown): { estado: number; codigo: string; mensaje: string } | null {
  if (typeof error !== 'object' || error === null || !('type' in error)) return null;
  const tipo = (error as { type?: unknown }).type;
  if (tipo === 'entity.too.large') {
    return {
      estado: HttpStatus.PAYLOAD_TOO_LARGE,
      codigo: 'CUERPO_MUY_GRANDE',
      mensaje: 'La solicitud supera el límite permitido de 100 KB.',
    };
  }
  if (tipo === 'entity.parse.failed') {
    return {
      estado: HttpStatus.BAD_REQUEST,
      codigo: 'JSON_INVALIDO',
      mensaje: 'El cuerpo de la solicitud no es un JSON válido.',
    };
  }
  return null;
}

function mensajePorEstado(estado: number): string {
  switch (estado) {
    case 400:
      return 'Datos inválidos.';
    case 401:
      return 'Tu sesión terminó. Vuelve a ingresar.';
    case 403:
      return 'No tienes permiso para esta acción.';
    case 404:
      return 'No encontrado.';
    case 413:
      return 'La solicitud supera el límite permitido.';
    case 415:
      return 'Solo se acepta contenido JSON (application/json).';
    case 429:
      return 'Demasiados intentos. Espera un momento.';
    default:
      return 'No se pudo completar la acción.';
  }
}
