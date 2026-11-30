import 'reflect-metadata';
import { HttpStatus, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { json, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import type { ErrorApi } from '@taco/shared';
import { AppModule } from './app.module.js';
import { FiltroErrores } from './filters/errores.filter.js';

const METODOS_CON_CUERPO = new Set(['POST', 'PATCH', 'PUT']);

async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true, bodyParser: false });
  const config = app.get(ConfigService);

  // Detrás del proxy de Dokploy/Traefik: confiar en un salto para leer la IP real del cliente
  const instanciaExpress = app.getHttpAdapter().getInstance();
  instanciaExpress.set('trust proxy', 1);
  instanciaExpress.disable('x-powered-by');

  app.use(
    helmet({
      // El frontend vive en otro subdominio del mismo sitio (billar.… → api.billar.…)
      crossOriginResourcePolicy: { policy: 'same-site' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
        },
      },
    }),
  );

  // Rechazar Content-Type distinto de JSON en POST/PATCH/PUT. Las solicitudes sin cuerpo ni
  // Content-Type pasan aquí; las rutas que escriben así exigen JSON con ContenidoJsonGuard.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!METODOS_CON_CUERPO.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const contentType = req.headers['content-type'];
    const tieneCuerpo =
      Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding'] !== undefined;

    if (contentType !== undefined || tieneCuerpo) {
      const json = /^application\/json(?:\s*;|$)/i.test(contentType ?? '');
      const multipart = /^multipart\/form-data(?:\s*;|$)/i.test(contentType ?? '');
      if (!contentType || (!json && !multipart)) {
        res.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE).json({
          codigo: 'CONTENIDO_NO_SOPORTADO',
          mensaje: 'Solo se acepta contenido JSON (application/json).',
        } satisfies ErrorApi);
        return;
      }
    }

    next();
  });

  app.use(json({ limit: '100kb' }));

  // Traducir errores del analizador JSON (cuerpo > 100 KB o JSON mal formado) al formato estándar
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (typeof err === 'object' && err !== null && 'type' in err) {
      const tipo = (err as { type?: unknown }).type;
      if (tipo === 'entity.too.large') {
        res.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
          codigo: 'CUERPO_MUY_GRANDE',
          mensaje: 'La solicitud supera el límite permitido de 100 KB.',
        } satisfies ErrorApi);
        return;
      }
      if (tipo === 'entity.parse.failed') {
        res.status(HttpStatus.BAD_REQUEST).json({
          codigo: 'JSON_INVALIDO',
          mensaje: 'El cuerpo de la solicitud no es un JSON válido.',
        } satisfies ErrorApi);
        return;
      }
    }
    next(err);
  });

  app.use(cookieParser(config.getOrThrow<string>('SECRETO_COOKIES')));
  app.enableCors({
    origin: config.getOrThrow<string>('ORIGENES_PERMITIDOS').split(',').map((o) => o.trim()),
    credentials: true,
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new FiltroErrores());
  app.enableShutdownHooks();

  const puerto = config.getOrThrow<number>('PUERTO');
  await app.listen(puerto);
  Logger.log(`API TACO escuchando en http://localhost:${puerto}/api/v1`, 'Inicio');
}

void iniciar();
