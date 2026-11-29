import 'reflect-metadata';
import { createHash, createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { FiltroErrores } from '../../src/filters/errores.filter.js';

const SECRETO = 'secreto-de-prueba-con-mas-de-treinta-y-dos-caracteres';
const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const MESA_ID = '01950000-0000-7000-8000-000000000600';

interface OpcionesUsuario {
  permisos?: string[];
  debeCambiarClave?: boolean;
  estadoOrganizacion?: 'ACTIVO' | 'INACTIVO';
}

function filaSesion(token: string, opciones: OpcionesUsuario) {
  const ahora = new Date();
  return {
    id: `sesion-${token}`,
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
      organizacion_id: ORG_ID,
      correo: 'x@x.bo',
      estado: 'ACTIVO',
      eliminado_en: null,
      es_propietario: false,
      es_admin_plataforma: false,
      debe_cambiar_clave: opciones.debeCambiarClave ?? false,
      bloqueo_permanente: false,
      version_sesion: 1,
      organizacion: { estado: opciones.estadoOrganizacion ?? 'ACTIVO' },
      persona: { nombres: 'X', apellidos: null },
      sucursales: [
        {
          id: 'us',
          sucursal_id: SUC_ID,
          estado: 'ACTIVO',
          rol: {
            id: 'r',
            nombre: 'Rol',
            estado: 'ACTIVO',
            permisos: (opciones.permisos ?? []).map((codigo) => ({ valor: 'true', permiso: { codigo } })),
          },
        },
      ],
    },
    sucursal: { id: SUC_ID, organizacion_id: ORG_ID, estado: 'ACTIVO', eliminado_en: null },
    dispositivo: null,
  };
}

const USUARIOS: Record<string, OpcionesUsuario> = {
  cajero: { permisos: ['mesas.abrir'] },
  encargado: { permisos: ['mesas.editar', 'usuarios.gestionar'] },
  pendiente: { permisos: ['mesas.editar'], debeCambiarClave: true },
  suspendido: { permisos: ['mesas.editar'], estadoOrganizacion: 'INACTIVO' },
};

/** La aplicación completa (módulos y guards reales) con una base simulada. */
describe('Seguridad de la API por HTTP', () => {
  let app: INestApplication;
  let base: string;
  const revocadas = vi.fn().mockResolvedValue({ count: 1 });

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgresql://sin-uso@localhost:1/sin_uso';
    process.env.SECRETO_COOKIES = SECRETO;
    const porHash = new Map(
      Object.entries(USUARIOS).map(([token, o]) => [createHash('sha256').update(token).digest('hex'), filaSesion(token, o)]),
    );
    const prisma = {
      sesion: {
        findUnique: async ({ where }: { where: { hash_token: string } }) => porHash.get(where.hash_token) ?? null,
        updateMany: revocadas,
      },
      bitacora: { create: vi.fn().mockResolvedValue({}) },
      mesa: { findMany: async () => [] },
    };

    const { AppModule } = await import('../../src/app.module.js');
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = modulo.createNestApplication({ bodyParser: false, logger: false });
    app.use(json());
    app.use(cookieParser(process.env.SECRETO_COOKIES));
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new FiltroErrores());
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  async function pedir(usuario: string, metodo: string, ruta: string, cuerpo?: unknown, tipo?: string) {
    const firma = createHmac('sha256', SECRETO).update(usuario).digest('base64').replace(/=+$/, '');
    const contentType = tipo ?? (cuerpo === undefined ? undefined : 'application/json');
    const respuesta = await fetch(`${base}/api/v1${ruta}`, {
      method: metodo,
      headers: {
        Cookie: `taco_sesion=${encodeURIComponent(`s:${usuario}.${firma}`)}`,
        ...(contentType ? { 'Content-Type': contentType } : {}),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const texto = await respuesta.text();
    return { estado: respuesta.status, codigo: texto ? (JSON.parse(texto) as { codigo?: string }).codigo : undefined };
  }

  it('sin mesas.editar, las cuatro escrituras de mesas dan 403', async () => {
    const casos: Array<[string, string, unknown?]> = [
      ['POST', '/mesas', { codigo: 'A', nombre: 'A', tipoMesaId: MESA_ID }],
      ['PATCH', `/mesas/${MESA_ID}`, { version: 1 }],
      ['PUT', '/mesas/orden', { orden: [{ id: MESA_ID, orden: 0 }] }],
      ['DELETE', `/mesas/${MESA_ID}`],
    ];
    for (const [metodo, ruta, cuerpo] of casos) {
      expect(await pedir('cajero', metodo, ruta, cuerpo)).toEqual({ estado: 403, codigo: 'SIN_PERMISO' });
    }
    expect((await pedir('cajero', 'GET', '/mesas')).estado).toBe(200);
  });

  it('desbloquear exige usuarios.gestionar', async () => {
    expect(await pedir('cajero', 'POST', `/usuarios/${MESA_ID}/desbloquear`, {})).toEqual({
      estado: 403,
      codigo: 'SIN_PERMISO',
    });
  });

  it('cajero no puede listar usuarios ni roles', async () => {
    expect(await pedir('cajero', 'GET', '/usuarios')).toEqual({ estado: 403, codigo: 'SIN_PERMISO' });
    expect(await pedir('cajero', 'GET', '/roles')).toEqual({ estado: 403, codigo: 'SIN_PERMISO' });
    expect(await pedir('cajero', 'POST', '/roles', { nombre: 'X', descripcion: null, permisos: {} })).toEqual({
      estado: 403,
      codigo: 'SIN_PERMISO',
    });
  });

  it('un entero fuera de rango da 400', async () => {
    expect(
      await pedir('encargado', 'PUT', '/mesas/orden', { orden: [{ id: MESA_ID, orden: 99_999_999_999 }] }),
    ).toEqual({ estado: 400, codigo: 'DATOS_INVALIDOS' });
  });

  it('salir exige Content-Type: application/json', async () => {
    revocadas.mockClear();
    expect(await pedir('cajero', 'POST', '/auth/salir')).toEqual({ estado: 415, codigo: 'CONTENIDO_NO_SOPORTADO' });
    expect(revocadas).not.toHaveBeenCalled();

    expect((await pedir('cajero', 'POST', '/auth/salir', undefined, 'application/json')).estado).toBe(204);
    expect(revocadas).toHaveBeenCalled();
  });

  it('con la clave pendiente solo se permite auth/*', async () => {
    expect(await pedir('pendiente', 'GET', '/mesas')).toEqual({ estado: 403, codigo: 'DEBE_CAMBIAR_CLAVE' });
    expect((await pedir('pendiente', 'POST', '/auth/salir', {})).estado).toBe(204);
  });

  it('con la organización inactiva todo da 403, salvo cerrar la sesión', async () => {
    for (const ruta of ['/mesas', '/salon', '/auth/yo']) {
      expect(await pedir('suspendido', 'GET', ruta)).toEqual({ estado: 403, codigo: 'ORGANIZACION_INACTIVA' });
    }
    expect((await pedir('suspendido', 'POST', '/auth/salir', {})).estado).toBe(204);
  });

  it('Socket.IO no sirve su cliente', async () => {
    const respuesta = await fetch(`${base}/socket.io/socket.io.js`);
    expect(respuesta.status).not.toBe(200);
    expect(respuesta.headers.get('etag') ?? '').not.toMatch(/\d+\.\d+\.\d+/);
  });
});
