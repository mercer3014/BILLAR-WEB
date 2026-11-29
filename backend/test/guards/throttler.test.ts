import 'reflect-metadata';
import { HttpStatus, type ArgumentsHost, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerException, ThrottlerStorageService } from '@nestjs/throttler';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthController } from '../../src/controllers/auth.controller.js';
import { SalonController } from '../../src/controllers/salon.controller.js';
import { ErrorNegocio } from '../../src/errors/error-negocio.js';
import { FiltroErrores } from '../../src/filters/errores.filter.js';
import { LimiteSolicitudesGuard } from '../../src/guards/limite-solicitudes.guard.js';

function crearContextoHttp(
  clase: Function,
  handler: Function,
  ip: string,
): { ctx: ExecutionContext; cabeceras: Record<string, string | number> } {
  const cabeceras: Record<string, string | number> = {};
  const req = { ip, headers: {}, socket: { remoteAddress: ip } };
  const res = {
    header: (k: string, v: string | number) => {
      cabeceras[k] = v;
    },
    setHeader: (k: string, v: string | number) => {
      cabeceras[k] = v;
    },
  };

  const ctx = {
    getType: () => 'http',
    getClass: () => clase,
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;

  return { ctx, cabeceras };
}

function formatearConFiltro(error: unknown) {
  const status = vi.fn().mockReturnThis();
  const json = vi.fn();
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status, json }),
    }),
  } as unknown as ArgumentsHost;
  new FiltroErrores().catch(error, host);
  return {
    estado: status.mock.calls[0]?.[0] as number,
    cuerpo: json.mock.calls[0]?.[0] as { codigo: string; mensaje: string },
  };
}

describe('LimiteSolicitudesGuard (@nestjs/throttler)', () => {
  const storages: ThrottlerStorageService[] = [];

  afterEach(() => {
    while (storages.length > 0) {
      storages.pop()?.onApplicationShutdown();
    }
  });

  async function crearGuard() {
    const storage = new ThrottlerStorageService();
    storages.push(storage);
    const guard = new LimiteSolicitudesGuard(
      [{ name: 'default', ttl: 60_000, limit: 300 }],
      storage,
      new Reflector(),
    );
    await guard.onModuleInit();
    return guard;
  }

  it('limita /auth/ingresar y /auth/ingresar-pin a 10/min por IP y responde 429 DEMASIADOS_INTENTOS', async () => {
    const guard = await crearGuard();

    // 10 intentos en /auth/ingresar pasan para IP A
    for (let i = 0; i < 10; i++) {
      const { ctx } = crearContextoHttp(AuthController, AuthController.prototype.ingresar, '203.0.113.10');
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }

    // 11.º intento desde la misma IP falla con 429 y formato { codigo: 'DEMASIADOS_INTENTOS', mensaje }
    let errorCapturado: unknown;
    try {
      const { ctx } = crearContextoHttp(AuthController, AuthController.prototype.ingresar, '203.0.113.10');
      await guard.canActivate(ctx);
    } catch (err) {
      errorCapturado = err;
    }
    expect(errorCapturado).toBeInstanceOf(ErrorNegocio);
    const respuesta = formatearConFiltro(errorCapturado);
    expect(respuesta.estado).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(respuesta.cuerpo.codigo).toBe('DEMASIADOS_INTENTOS');
    expect(respuesta.cuerpo.mensaje).toBeTruthy();

    // Otra IP no queda bloqueada
    const { ctx: ctxOtraIp } = crearContextoHttp(AuthController, AuthController.prototype.ingresar, '203.0.113.11');
    await expect(guard.canActivate(ctxOtraIp)).resolves.toBe(true);

    // /auth/ingresar-pin también respeta su límite de 10/min
    for (let i = 0; i < 10; i++) {
      const { ctx } = crearContextoHttp(AuthController, AuthController.prototype.ingresarPin, '203.0.113.20');
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }
    const { ctx: ctxPin11 } = crearContextoHttp(AuthController, AuthController.prototype.ingresarPin, '203.0.113.20');
    await expect(guard.canActivate(ctxPin11)).rejects.toMatchObject({
      codigo: 'DEMASIADOS_INTENTOS',
      estadoHttp: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it('aplica el límite global de 300/min por IP en rutas generales y traduce ThrottlerException en FiltroErrores', async () => {
    const guard = await crearGuard();

    for (let i = 0; i < 300; i++) {
      const { ctx } = crearContextoHttp(SalonController, SalonController.prototype.obtener, '198.51.100.5');
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }

    const { ctx: ctx301 } = crearContextoHttp(SalonController, SalonController.prototype.obtener, '198.51.100.5');
    await expect(guard.canActivate(ctx301)).rejects.toMatchObject({
      codigo: 'DEMASIADOS_INTENTOS',
      estadoHttp: HttpStatus.TOO_MANY_REQUESTS,
    });

    // FiltroErrores también traduce ThrottlerException directa al mismo formato
    const resDirecta = formatearConFiltro(new ThrottlerException());
    expect(resDirecta.estado).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(resDirecta.cuerpo.codigo).toBe('DEMASIADOS_INTENTOS');
  });
});
