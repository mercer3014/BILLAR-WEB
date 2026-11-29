import 'reflect-metadata';
import type { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import type { Socket } from 'socket.io';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventosGateway, INTERVALO_REVALIDACION_MS } from '../../src/gateways/eventos.gateway.js';
import type { SesionesModel } from '../../src/models/sesiones.model.js';
import { SesionesService, type SesionValidada } from '../../src/services/sesiones.service.js';

const SECRETO = 'secreto-de-prueba-con-mas-de-treinta-y-dos-caracteres';
const SUC_ID = '01950000-0000-7000-8000-000000000010';

function sesionValida(sesionId: string, cambios: Partial<SesionValidada> = {}): SesionValidada {
  return {
    sesionId,
    usuarioId: 'u',
    organizacionId: 'o',
    sucursalId: SUC_ID,
    dispositivoId: null,
    esPropietario: false,
    esAdminPlataforma: false,
    permisos: {},
    debeCambiarClave: false,
    organizacionActiva: true,
    renovada: false,
    expiraEn: new Date(),
    ...cambios,
  };
}

function crearSocket(id: string, token: string) {
  const firma = createHmac('sha256', SECRETO).update(token).digest('base64').replace(/=+$/, '');
  const socket = {
    id,
    handshake: { headers: { cookie: `taco_sesion=${encodeURIComponent(`s:${token}.${firma}`)}` } },
    data: {} as Record<string, unknown>,
    disconnected: false,
    join: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn(),
  };
  return socket;
}

/** Gateway con un SesionesService real, al que se le controla la validación. */
function crearEntorno() {
  const vigentes = new Map<string, SesionValidada>();
  const modelo = { revocar: vi.fn().mockResolvedValue(undefined) };
  const config = { get: vi.fn(), getOrThrow: vi.fn().mockReturnValue(SECRETO) };
  const sesiones = new SesionesService(modelo as unknown as SesionesModel, config as unknown as ConfigService);
  const validar = vi.spyOn(sesiones, 'validar').mockImplementation(async (token) => vigentes.get(token) ?? null);
  const gateway = new EventosGateway(sesiones, config as unknown as ConfigService);

  async function conectar(id: string, token: string) {
    const socket = crearSocket(id, token);
    await gateway.handleConnection(socket as unknown as Socket);
    return socket;
  }
  return { gateway, sesiones, validar, vigentes, conectar };
}

describe('EventosGateway — la sesión se sigue comprobando', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('cada 60 s revalida sin renovar y corta solo los sockets cuya sesión ya no vale', async () => {
    vi.useFakeTimers();
    const { gateway, validar, vigentes, conectar } = crearEntorno();
    vigentes.set('a', sesionValida('s-a'));
    vigentes.set('b', sesionValida('s-b'));
    gateway.onModuleInit();
    const a = await conectar('sock-a', 'a');
    const b = await conectar('sock-b', 'b');
    validar.mockClear();

    vigentes.delete('a'); // vencida, revocada o dispositivo desactivado
    await vi.advanceTimersByTimeAsync(INTERVALO_REVALIDACION_MS);

    expect(INTERVALO_REVALIDACION_MS).toBe(60_000);
    expect(a.disconnect).toHaveBeenCalledWith(true);
    expect(b.disconnect).not.toHaveBeenCalled();
    expect(validar).toHaveBeenCalledWith('b', expect.any(Date), { renovar: false });

    gateway.onModuleDestroy();
    validar.mockClear();
    await vi.advanceTimersByTimeAsync(INTERVALO_REVALIDACION_MS * 2);
    expect(validar).not.toHaveBeenCalled();
  });

  it('al revocar una sesión (salir) corta al instante solo los sockets de esa sesión', async () => {
    const { gateway, sesiones, vigentes, conectar } = crearEntorno();
    vigentes.set('a', sesionValida('s-a'));
    vigentes.set('b', sesionValida('s-b'));
    gateway.onModuleInit();
    const a1 = await conectar('sock-a1', 'a');
    const a2 = await conectar('sock-a2', 'a');
    const b = await conectar('sock-b', 'b');

    await sesiones.revocar('s-a');

    expect(a1.disconnect).toHaveBeenCalledWith(true);
    expect(a2.disconnect).toHaveBeenCalledWith(true);
    expect(b.disconnect).not.toHaveBeenCalled();
    gateway.onModuleDestroy();
  });

  it('un fallo pasajero al revalidar no corta el socket', async () => {
    const { gateway, validar, vigentes, conectar } = crearEntorno();
    vigentes.set('a', sesionValida('s-a'));
    const a = await conectar('sock-a', 'a');

    validar.mockRejectedValueOnce(new Error('base no disponible'));
    await gateway.revalidarConexiones();

    expect(a.disconnect).not.toHaveBeenCalled();
  });

  it.each([{ debeCambiarClave: true }, { organizacionActiva: false }])('no admite el socket con %o', async (cambios) => {
    const { vigentes, conectar } = crearEntorno();
    vigentes.set('a', sesionValida('s-a', cambios));

    const a = await conectar('sock-a', 'a');

    expect(a.disconnect).toHaveBeenCalledWith(true);
    expect(a.join).not.toHaveBeenCalled();
  });

  it('no publica el cliente de Socket.IO', () => {
    expect(Reflect.getMetadata('websockets:gateway_options', EventosGateway)).toMatchObject({ serveClient: false });
  });
});
