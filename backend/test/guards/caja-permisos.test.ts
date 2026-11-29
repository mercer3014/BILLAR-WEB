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
const ID = '01950000-0000-7000-8000-000000000600';

/** Sesión de un cajero con los permisos reales del rol inicial. */
function sesionCajero() {
  const ahora = new Date();
  return {
    id: 'sesion-cajero',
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
            permisos: Object.entries(ROLES_INICIALES.Cajero).map(([codigo, valor]) => ({ valor, permiso: { codigo } })),
          },
        },
      ],
    },
    sucursal: { id: SUC_ID, organizacion_id: 'org', estado: 'ACTIVO', eliminado_en: null },
    dispositivo: null,
  };
}

describe('Caja por HTTP: permisos y validación', () => {
  let app: INestApplication;
  let base: string;
  const transaccion = vi.fn();

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://sin-uso@localhost:1/sin_uso';
    process.env.SECRETO_COOKIES = SECRETO;
    const hash = createHash('sha256').update('cajero').digest('hex');
    const prisma = {
      sesion: {
        findUnique: async ({ where }: { where: { hash_token: string } }) => (where.hash_token === hash ? sesionCajero() : null),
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

  async function pedir(metodo: 'GET' | 'POST', ruta: string, cuerpo?: unknown) {
    const firma = createHmac('sha256', SECRETO).update('cajero').digest('base64').replace(/=+$/, '');
    const respuesta = await fetch(`${base}/api/v1${ruta}`, {
      method: metodo,
      headers: { Cookie: `taco_sesion=${encodeURIComponent(`s:cajero.${firma}`)}`, 'Content-Type': 'application/json' },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
    });
    return { estado: respuesta.status, codigo: ((await respuesta.json()) as { codigo?: string }).codigo };
  }

  it('un cajero sin caja.ver_esperado no puede pedir el reporte X', async () => {
    expect(await pedir('GET', '/caja/reporte-x')).toEqual({ estado: 403, codigo: 'SIN_PERMISO' });
    expect(transaccion).not.toHaveBeenCalled();
  });

  it('no acepta totales, esperados ni diferencias enviados por el cliente', async () => {
    for (const [ruta, cuerpo] of [
      ['/caja/turnos', { conteo: [], fondoInicial: 500 }],
      ['/caja/turnos', { conteo: [{ denominacionId: ID, cantidad: -1 }] }],
      [`/caja/turnos/${ID}/arqueo`, { conteo: [], efectivoEsperado: 0 }],
      [`/caja/turnos/${ID}/cerrar`, { fondoSiguiente: 0, diferencia: 0 }],
      ['/caja/movimientos', { clase: 'EGRESO', monto: 10, concepto: 'Sin motivo' }],
    ] as const) {
      expect(await pedir('POST', ruta, cuerpo)).toEqual({ estado: 400, codigo: 'DATOS_INVALIDOS' });
    }
    expect(transaccion).not.toHaveBeenCalled();
  });

  it('una clave de envío mal formada se rechaza', async () => {
    expect(
      await pedir('POST', '/caja/movimientos', { clase: 'SANGRIA', monto: 10, concepto: 'Retiro', claveIdempotencia: 'x' }),
    ).toEqual({ estado: 400, codigo: 'DATOS_INVALIDOS' });
  });
});
