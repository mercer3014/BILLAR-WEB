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

function sesionCajero() {
  const ahora = new Date();
  return {
    id: 'sesion-cajero',
    usuario_id: 'u',
    sucursal_id: SUC_ID,
    dispositivo_id: null,
    metodo: 'CONTRASENA' as const,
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
            permisos: Object.entries(ROLES_INICIALES.Cajero)
              .filter(([c]) => c !== 'barra.ver')
              .map(([codigo, valor]) => ({ valor, permiso: { codigo } })),
          },
        },
      ],
    },
    sucursal: { id: SUC_ID, organizacion_id: 'org', estado: 'ACTIVO', eliminado_en: null },
    dispositivo: null,
  };
}

describe('Barra: permiso barra.ver', () => {
  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://sin-uso@localhost:1/sin_uso';
    process.env.SECRETO_COOKIES = SECRETO;
    const sha = (t: string) => createHash('sha256').update(t).digest('hex');
    const sesiones = new Map([[sha('sin-barra'), () => sesionCajero()]]);
    const prisma = {
      sesion: {
        findUnique: async ({ where }: { where: { hash_token: string } }) => sesiones.get(where.hash_token)?.() ?? null,
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      itemCuenta: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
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

  it('GET /barra sin permiso responde 403', async () => {
    const firma = createHmac('sha256', SECRETO).update('sin-barra').digest('base64').replace(/=+$/, '');
    const res = await fetch(`${base}/api/v1/barra`, {
      headers: { Cookie: `taco_sesion=${encodeURIComponent(`s:sin-barra.${firma}`)}` },
    });
    expect(res.status).toBe(403);
  });
});