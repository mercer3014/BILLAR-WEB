import { HttpStatus, type ArgumentsHost } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Socket } from 'socket.io';
import cookieParser from 'cookie-parser';
import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { crearDispositivoSchema } from '../../src/controllers/dispositivos.controller.js';
import { FiltroErrores } from '../../src/filters/errores.filter.js';
import {
  EventosGateway,
  extraerTokenSesionFirmado,
  salaSucursal,
} from '../../src/gateways/eventos.gateway.js';
import type { DispositivosModel } from '../../src/models/dispositivos.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { DispositivosService } from '../../src/services/dispositivos.service.js';
import { hashTokenSha256, type SesionesService } from '../../src/services/sesiones.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const SECRETO = 'secreto-de-prueba-con-mas-de-treinta-y-dos-caracteres';
const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const USUARIO_ID = '01950000-0000-7000-8000-000000000100';
const DISP_ID = '01950000-0000-7000-8000-000000000400';
const SESION_ID = '01950000-0000-7000-8000-000000000500';

const CTX: ContextoSolicitud = {
  usuarioId: USUARIO_ID,
  organizacionId: ORG_ID,
  sucursalId: SUC_ID,
  sesionId: SESION_ID,
  dispositivoId: null,
  permisos: { 'dispositivos.gestionar': 'true' },
  ip: '127.0.0.1',
  agenteUsuario: 'Vitest',
};

function firmarCookie(valor: string, secreto: string): string {
  const firma = createHmac('sha256', secreto).update(valor).digest('base64').replace(/=+$/, '');
  return encodeURIComponent(`s:${valor}.${firma}`);
}

describe('DispositivosService y validación estricta', () => {
  it('rechaza campos desconocidos en crearDispositivoSchema', () => {
    const invalido = crearDispositivoSchema.safeParse({
      nombre: 'Tablet 1',
      tipo: 'TABLET',
      sucursalId: SUC_ID,
    });
    expect(invalido.success).toBe(false);

    const valido = crearDispositivoSchema.safeParse({ nombre: '  Tablet  Caja 1 ', tipo: 'TABLET' });
    expect(valido.success).toBe(true);
    if (valido.success) expect(valido.data.nombre).toBe('Tablet Caja 1');
  });

  it('guarda solo sha256 del token, configura cookie de 400 días y registra bitácora al crear y revocar', async () => {
    const ahora = new Date('2026-11-28T22:00:00.000Z');
    const filaCreada = {
      id: DISP_ID,
      sucursal_id: SUC_ID,
      nombre: 'Tablet Caja',
      tipo: 'TABLET' as const,
      ultimo_uso_en: null,
      estado: 'ACTIVO' as const,
      registrado_por: USUARIO_ID,
      creado_en: ahora,
    };

    const model = {
      listar: vi.fn().mockResolvedValue([filaCreada]),
      buscarPorId: vi.fn().mockResolvedValue(filaCreada),
      crear: vi.fn().mockResolvedValue(filaCreada),
      revocar: vi.fn().mockResolvedValue({ ...filaCreada, estado: 'INACTIVO' as const }),
    };
    const bitacora = { registrar: vi.fn().mockResolvedValue(undefined) };
    const config = { get: vi.fn().mockReturnValue('production') };

    const service = new DispositivosService(
      model as unknown as DispositivosModel,
      bitacora as unknown as BitacoraService,
      config as unknown as ConfigService,
    );

    const { dispositivo, token } = await service.registrar(CTX, { nombre: 'Tablet Caja', tipo: 'TABLET' });
    expect(dispositivo.id).toBe(DISP_ID);
    expect(model.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        sucursal_id: SUC_ID,
        hash_token: hashTokenSha256(token),
        registrado_por: USUARIO_ID,
      }),
    );
    expect(bitacora.registrar).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({ modulo: 'dispositivos', accion: 'registrar', entidad_id: DISP_ID }),
    );

    const opciones = service.opcionesCookieDispositivo();
    expect(opciones).toMatchObject({
      httpOnly: true,
      signed: true,
      sameSite: 'lax',
      secure: true,
      maxAge: 400 * 24 * 60 * 60 * 1000,
    });

    await service.revocar(CTX, DISP_ID);
    expect(model.revocar).toHaveBeenCalledWith(SUC_ID, DISP_ID);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({ modulo: 'dispositivos', accion: 'revocar', entidad_id: DISP_ID }),
    );
  });
});

describe('EventosGateway — autenticación de Socket.IO por cookie firmada', () => {
  it('une a la sala de la sucursal si la cookie firmada y la sesión son válidas, y desconecta si no', async () => {
    const token = 'token-sesion-valido-123';
    const cookieFirmada = firmarCookie(token, SECRETO);
    expect(cookieParser.signedCookie(decodeURIComponent(cookieFirmada), SECRETO)).toBe(token);
    expect(extraerTokenSesionFirmado(`taco_sesion=${cookieFirmada}`, SECRETO)).toBe(token);
    expect(extraerTokenSesionFirmado(`taco_sesion=${token}`, SECRETO)).toBeNull();

    const sesiones = {
      validar: vi.fn().mockResolvedValue({
        sesionId: SESION_ID,
        usuarioId: USUARIO_ID,
        organizacionId: ORG_ID,
        sucursalId: SUC_ID,
        dispositivoId: null,
        esPropietario: false,
        esAdminPlataforma: false,
        permisos: {},
        debeCambiarClave: false,
        organizacionActiva: true,
        renovada: false,
        expiraEn: new Date(),
      }),
    };
    const config = {
      get: vi.fn().mockReturnValue('http://localhost:5190'),
      getOrThrow: vi.fn().mockReturnValue(SECRETO),
    };

    const gateway = new EventosGateway(
      sesiones as unknown as SesionesService,
      config as unknown as ConfigService,
    );

    const socketValido = {
      id: 'sock-1',
      handshake: { headers: { cookie: `taco_sesion=${cookieFirmada}` } },
      data: {},
      join: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn(),
    };
    await gateway.handleConnection(socketValido as unknown as Socket);
    expect(socketValido.join).toHaveBeenCalledWith(salaSucursal(SUC_ID));
    expect(socketValido.disconnect).not.toHaveBeenCalled();

    const socketInvalido = {
      id: 'sock-2',
      handshake: { headers: { cookie: 'taco_sesion=sin-firma' } },
      data: {},
      join: vi.fn(),
      disconnect: vi.fn(),
    };
    await gateway.handleConnection(socketInvalido as unknown as Socket);
    expect(socketInvalido.disconnect).toHaveBeenCalledWith(true);
    expect(socketInvalido.join).not.toHaveBeenCalled();
  });
});

describe('FiltroErrores — traducción de errores Prisma sin filtrar SQL ni stack', () => {
  function ejecutarFiltro(error: unknown) {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status, json }),
      }),
    } as unknown as ArgumentsHost;

    new FiltroErrores().catch(error, host);
    return { status: status.mock.calls[0]?.[0], cuerpo: json.mock.calls[0]?.[0] };
  }

  it('traduce P2002 → 409, P2003 → 422 y P2025 → 404 en español', () => {
    const p2002 = ejecutarFiltro({ code: 'P2002', clientVersion: '7.10.1', message: 'SQL UNIQUE constraint' });
    expect(p2002.status).toBe(HttpStatus.CONFLICT);
    expect(p2002.cuerpo.codigo).toBe('REGISTRO_DUPLICADO');
    expect(JSON.stringify(p2002.cuerpo)).not.toContain('SQL');

    const p2003 = ejecutarFiltro({ code: 'P2003', clientVersion: '7.10.1', message: 'Foreign key failed' });
    expect(p2003.status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(p2003.cuerpo.codigo).toBe('REFERENCIA_INVALIDA');

    const p2025 = ejecutarFiltro({ code: 'P2025', clientVersion: '7.10.1', message: 'Record not found' });
    expect(p2025.status).toBe(HttpStatus.NOT_FOUND);
    expect(p2025.cuerpo.codigo).toBe('NO_ENCONTRADO');
  });
});
