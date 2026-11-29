import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ErrorNegocio } from '../../src/errors/error-negocio.js';
import type { ArchivosModel, ArchivoFila } from '../../src/models/archivos.model.js';
import { ArchivosService } from '../../src/services/archivos.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const ORG = '01950000-0000-7000-8000-000000000001';
const OTRO_ORG = '01950000-0000-7000-8000-000000000099';
const ARCHIVO_ID = '01950000-0000-7000-8000-0000000000aa';

const PNG_VALIDO = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('datos')]);

const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000100',
  organizacionId: ORG,
  sucursalId: '01950000-0000-7000-8000-000000000010',
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'productos.editar': 'true' },
  esPropietario: false,
  ip: null,
  agenteUsuario: null,
};

function modelo(parcial: Partial<ArchivosModel>): ArchivosModel {
  return {
    buscarPorId: vi.fn(),
    buscarPorHash: vi.fn(),
    listarImagenes: vi.fn(),
    crear: vi.fn(),
    ...parcial,
  } as unknown as ArchivosModel;
}

function configMock(): { getOrThrow: (k: string) => string } {
  return { getOrThrow: () => 'backend/subidas-test' };
}

describe('ArchivosService', () => {
  it('rechaza un archivo que dice ser PNG pero es texto (400)', async () => {
    const servicio = new ArchivosService(modelo({}), configMock() as never);
    await expect(
      servicio.subir(CTX, 'producto', {
        buffer: Buffer.from('no soy una imagen'),
        mimetype: 'image/png',
        size: 20,
        originalname: 'falso.png',
      }),
    ).rejects.toMatchObject({ codigo: 'IMAGEN_INVALIDA', estadoHttp: HttpStatus.BAD_REQUEST });
  });

  it('rechaza más de 5 MB (413)', async () => {
    const servicio = new ArchivosService(modelo({}), configMock() as never);
    const grande = Buffer.alloc(5 * 1024 * 1024 + 1, 0xff);
    grande[0] = 0xff;
    grande[1] = 0xd8;
    grande[2] = 0xff;
    await expect(
      servicio.subir(CTX, 'producto', {
        buffer: grande,
        mimetype: 'image/jpeg',
        size: grande.length,
        originalname: 'grande.jpg',
      }),
    ).rejects.toMatchObject({ codigo: 'ARCHIVO_GRANDE', estadoHttp: HttpStatus.PAYLOAD_TOO_LARGE });
  });

  it('otra organización no ve el archivo (404)', async () => {
    const servicio = new ArchivosService(
      modelo({
        buscarPorId: async (organizacionId) =>
          organizacionId === ORG
            ? ({
                id: ARCHIVO_ID,
                organizacion_id: ORG,
                ruta: `${ORG}/x.webp`,
                nombre_original: null,
                tipo_mime: 'image/webp',
                tamano_bytes: 100,
                ancho: 10,
                alto: 10,
                hash_sha256: 'a'.repeat(64),
                creado_en: new Date(),
              } satisfies ArchivoFila)
            : null,
      }),
      configMock() as never,
    );
    const ctxOtro: ContextoSolicitud = { ...CTX, organizacionId: OTRO_ORG };
    await expect(servicio.servir(ctxOtro, ARCHIVO_ID)).rejects.toBeInstanceOf(ErrorNegocio);
    await expect(servicio.servir(ctxOtro, ARCHIVO_ID)).rejects.toMatchObject({ estadoHttp: HttpStatus.NOT_FOUND });
  });

  it('sin permiso para el uso (403)', async () => {
    const servicio = new ArchivosService(modelo({}), configMock() as never);
    const sinPermiso: ContextoSolicitud = { ...CTX, permisos: {} };
    await expect(
      servicio.subir(sinPermiso, 'producto', {
        buffer: PNG_VALIDO,
        mimetype: 'image/png',
        size: PNG_VALIDO.length,
        originalname: 'ok.png',
      }),
    ).rejects.toMatchObject({ codigo: 'SIN_PERMISO', estadoHttp: HttpStatus.FORBIDDEN });
  });
});