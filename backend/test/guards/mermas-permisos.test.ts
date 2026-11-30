import 'reflect-metadata';
import { createHash, createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ROLES_INICIALES } from '@taco/shared';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { FiltroErrores } from '../../src/filters/errores.filter.js';

const SECRETO = 'secreto-de-prueba-con-mas-de-treinta-y-dos-caracteres';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const PROD = '01950000-0000-7000-8000-000000000800';

function sesionConPermisos(permisos: Record<string, string>) {
  const ahora = new Date();
  return {
    id: 'sesion-prueba',
    usuario_id: 'u',
    sucursal_id: SUC_ID,
    dispositivo_id: null,
    metodo: 'CONTRASENA',
    version_sesion: 1,
    creada_en: ahora,
    ultima_actividad_en: ahora,
    expira_en: new Date(ahora.getTime() + 3_600_000),
    revocada_en: null,
    usuario: {
      id: 'u',
      organizacion_id: 'org',
      estado: 'ACTIVO',
      eliminado_en: null,
      es_propietario: false,
      es_admin_plataforma: false,
      debe_cambiar_clave: false,
      version_sesion: 1,
      organizacion: { estado: 'ACTIVO' },
      sucursales: [
        {
          sucursal_id: SUC_ID,
          estado: 'ACTIVO',
          rol: {
            estado: 'ACTIVO',
            permisos: Object.entries(permisos).map(([codigo, valor]) => ({ valor, permiso: { codigo } })),
          },
        },
      ],
    },
    sucursal: { id: SUC_ID, organizacion_id: 'org', estado: 'ACTIVO', eliminado_en: null },
    dispositivo: null,
  };
}

function cookieDe(token: string): string {
  const firma = createHmac('sha256', SECRETO).update(token).digest('base64').replace(/=+$/, '');
  return `taco_sesion=${encodeURIComponent(`s:${token}.${firma}`)}`;
}

describe('Mermas por HTTP: permisos y validación', () => {
  let app: INestApplication;
  let base: string;
  const transaccion = vi.fn();

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://sin-uso@localhost:1/sin_uso';
    process.env.SECRETO_COOKIES = SECRETO;
    const hashSinPermiso = createHash('sha256').update('sin-merma').digest('hex');
    const hashCajero = createHash('sha256').update('cajero-merma').digest('hex');

    const prisma = {
      sesion: {
        findUnique: async ({ where }: { where: { hash_token: string } }) => {
          if (where.hash_token === hashSinPermiso) return sesionConPermisos({ 'mesas.abrir': 'true' });
          if (where.hash_token === hashCajero) {
            return sesionConPermisos(ROLES_INICIALES.Cajero as Record<string, string>);
          }
          return null;
        },
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: transaccion,
    };

    const { AppModule } = await import('../../src/app.module.js');
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = modulo.createNestApplication({ bodyParser: false, logger: false });
    app.use(json());
    app.use(cookieParser(SECRETO));
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new FiltroErrores());
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  it('sin permiso inventario.merma devuelve 403 y no toca la base', async () => {
    const respuesta = await fetch(`${base}/api/v1/mermas`, {
      method: 'POST',
      headers: { Cookie: cookieDe('sin-merma'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ productoId: PROD, cantidad: 1, clase: 'ROTURA' }),
    });
    expect(respuesta.status).toBe(403);
    expect(((await respuesta.json()) as { codigo?: string }).codigo).toBe('SIN_PERMISO');
    expect(transaccion).not.toHaveBeenCalled();
  });

  it('clase OTRA sin nota devuelve 400 y no toca la base', async () => {
    const respuesta = await fetch(`${base}/api/v1/mermas`, {
      method: 'POST',
      headers: { Cookie: cookieDe('cajero-merma'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ productoId: PROD, cantidad: 1, clase: 'OTRA' }),
    });
    expect(respuesta.status).toBe(400);
    expect(transaccion).not.toHaveBeenCalled();
  });

  it('clase OTRA con nota en blanco devuelve 400', async () => {
    const respuesta = await fetch(`${base}/api/v1/mermas`, {
      method: 'POST',
      headers: { Cookie: cookieDe('cajero-merma'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ productoId: PROD, cantidad: 1, clase: 'OTRA', nota: '   ' }),
    });
    expect(respuesta.status).toBe(400);
    expect(transaccion).not.toHaveBeenCalled();
  });
});
