import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { FiltroErrores } from './common/filtros/filtro-errores.js';

async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);

  // Detrás del proxy de Dokploy/Traefik: confiar en un salto para leer la IP real del cliente
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.use(helmet());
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
