import { HttpStatus, type ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Reflector } from '@nestjs/core';
import * as argon2 from 'argon2';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BLOQUEO, cambiarClaveSchema, type EstadoBloqueo } from '@taco/shared';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';
import type { PrismaService } from '../../src/database/prisma.service.js';
import { ErrorNegocio } from '../../src/errors/error-negocio.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { PermisosGuard } from '../../src/guards/permisos.guard.js';
import type { SolicitudAutenticada } from '../../src/guards/autenticacion.guard.js';
import type { IntentosModel } from '../../src/models/intentos.model.js';
import type { SesionConRelaciones, SesionesModel } from '../../src/models/sesiones.model.js';
import {
  UsuariosModel,
  type DispositivoAuthFila,
  type SucursalActivaFila,
  type UsuarioAuthFila,
  type UsuarioSucursalPinFila,
} from '../../src/models/usuarios.model.js';
import { AuthService } from '../../src/services/auth.service.js';
import { hashTokenSha256, SesionesService } from '../../src/services/sesiones.service.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_1_ID = '01950000-0000-7000-8000-000000000010';
const SUC_2_ID = '01950000-0000-7000-8000-000000000020';
const USUARIO_ID = '01950000-0000-7000-8000-000000000100';
const US_SUC_ID = '01950000-0000-7000-8000-000000000200';
const ROL_ID = '01950000-0000-7000-8000-000000000300';
const DISP_ID = '01950000-0000-7000-8000-000000000400';
const SESION_ID = '01950000-0000-7000-8000-000000000500';

const AHORA = new Date('2026-11-28T22:00:00.000Z');
const META = { ip: '192.168.1.50', agenteUsuario: 'Vitest/1.0' };

let HASH_CLAVE_VALIDA: string;
let HASH_PIN_VALIDO: string;

beforeAll(async () => {
  HASH_CLAVE_VALIDA = await argon2.hash('ClaveSegura2026', { type: argon2.argon2id });
  HASH_PIN_VALIDO = await argon2.hash('1234', { type: argon2.argon2id });
});

function crearSucursal(id = SUC_1_ID, codigo = 'CENTRAL', nombre = 'Sucursal Central'): SucursalActivaFila {
  return {
    id,
    organizacion_id: ORG_ID,
    codigo,
    nombre,
    zona_horaria: 'America/La_Paz',
    estado: 'ACTIVO',
    eliminado_en: null,
  };
}

function crearUsuario(cambios: Partial<UsuarioAuthFila> = {}): UsuarioAuthFila {
  const suc1 = crearSucursal();
  return {
    id: USUARIO_ID,
    organizacion_id: ORG_ID,
    correo: 'encargado@eljunte.bo',
    hash_contrasena: HASH_CLAVE_VALIDA,
    es_admin_plataforma: false,
    es_propietario: false,
    estado: 'ACTIVO',
    debe_cambiar_clave: false,
    intentos_fallidos: 0,
    nivel_bloqueo: 0,
    bloqueado_hasta: null,
    bloqueo_permanente: false,
    version_sesion: 1,
    eliminado_en: null,
    organizacion: { estado: 'ACTIVO' },
    persona: { nombres: 'Carlos', apellidos: 'Mendoza' },
    sucursales: [
      {
        id: US_SUC_ID,
        sucursal_id: SUC_1_ID,
        estado: 'ACTIVO',
        sucursal: suc1,
        rol: {
          id: ROL_ID,
          nombre: 'Encargado',
          estado: 'ACTIVO',
          permisos: [
            { valor: 'true', permiso: { codigo: 'mesas.editar' } },
            { valor: '20', permiso: { codigo: 'descuentos.aplicar' } },
          ],
        },
      },
    ],
    ...cambios,
  };
}

function crearDispositivo(estadoOrganizacion: 'ACTIVO' | 'INACTIVO' = 'ACTIVO'): DispositivoAuthFila {
  return {
    id: DISP_ID,
    sucursal_id: SUC_1_ID,
    nombre: 'Caja Principal',
    estado: 'ACTIVO',
    sucursal: { ...crearSucursal(), organizacion: { estado: estadoOrganizacion } },
  };
}

function crearEntornoAuth() {
  const usuariosModel = {
    buscarPorCorreo: vi.fn(),
    buscarPorId: vi.fn(),
    listarSucursalesActivasOrganizacion: vi.fn().mockResolvedValue([crearSucursal()]),
    buscarDispositivoPorHash: vi.fn(),
    buscarUsuarioSucursalPorId: vi.fn(),
    listarUsuariosPinPorSucursal: vi.fn(),
    actualizarBloqueoContrasena: vi.fn().mockResolvedValue(undefined),
    registrarIngresoContrasenaExitoso: vi.fn().mockResolvedValue(undefined),
    actualizarBloqueoPin: vi.fn().mockResolvedValue(undefined),
    registrarIngresoPinExitoso: vi.fn().mockResolvedValue(undefined),
    cambiarContrasena: vi.fn().mockResolvedValue(2),
    conBloqueoUsuario: vi.fn(
      async <T>(
        usuarioId: string,
        fn: (estado: EstadoBloqueo, guardar: (nuevo: EstadoBloqueo) => Promise<void>) => Promise<T>,
      ): Promise<T> => {
        const ultimo = usuariosModel.buscarPorCorreo.mock.results.at(-1)?.value as
          | Promise<UsuarioAuthFila | null>
          | undefined;
        const fila = ultimo ? await ultimo : null;
        const estado: EstadoBloqueo = {
          intentosFallidos: fila?.intentos_fallidos ?? 0,
          nivelBloqueo: fila?.nivel_bloqueo ?? 0,
          bloqueadoHasta: fila?.bloqueado_hasta ?? null,
          bloqueoPermanente: fila?.bloqueo_permanente ?? false,
        };
        return fn(estado, (nuevo) => usuariosModel.actualizarBloqueoContrasena(usuarioId, nuevo));
      },
    ),
    conBloqueoUsuarioSucursal: vi.fn(
      async <T>(
        sucursalId: string,
        usuarioSucursalId: string,
        fn: (
          estado: EstadoBloqueo,
          guardar: (
            nuevo: EstadoBloqueo,
            exito?: { usuarioId: string; dispositivoId: string; ahora: Date },
          ) => Promise<void>,
        ) => Promise<T>,
      ): Promise<T> => {
        const ultimo = usuariosModel.buscarUsuarioSucursalPorId.mock.results.at(-1)?.value as
          | Promise<UsuarioSucursalPinFila | null>
          | undefined;
        const fila = ultimo ? await ultimo : null;
        const nivel = fila?.nivel_bloqueo_pin ?? 0;
        const estado: EstadoBloqueo = {
          intentosFallidos: fila?.intentos_pin ?? 0,
          nivelBloqueo: nivel,
          bloqueadoHasta: fila?.pin_bloqueado_hasta ?? null,
          bloqueoPermanente: nivel >= BLOQUEO.NIVEL_PERMANENTE || Boolean(fila?.usuario.bloqueo_permanente),
        };
        return fn(estado, async (nuevo, exito) => {
          if (exito) {
            await usuariosModel.registrarIngresoPinExitoso(
              sucursalId,
              usuarioSucursalId,
              exito.usuarioId,
              exito.dispositivoId,
              nuevo,
              exito.ahora,
            );
          } else {
            await usuariosModel.actualizarBloqueoPin(sucursalId, usuarioSucursalId, nuevo);
          }
        });
      },
    ),
  };

  const sesionesModel = {
    crear: vi.fn().mockImplementation(async (datos) => ({
      id: SESION_ID,
      usuario_id: datos.usuario_id,
      sucursal_id: datos.sucursal_id,
      dispositivo_id: datos.dispositivo_id,
      metodo: datos.metodo,
      version_sesion: datos.version_sesion,
      creada_en: datos.ultima_actividad_en,
      ultima_actividad_en: datos.ultima_actividad_en,
      expira_en: datos.expira_en,
    })),
    buscarPorHashToken: vi.fn(),
    buscarResumenPorId: vi.fn().mockResolvedValue({ id: SESION_ID, metodo: 'CONTRASENA' }),
    actualizarActividad: vi.fn().mockResolvedValue(undefined),
    revocar: vi.fn().mockResolvedValue(undefined),
  };

  const intentosModel = {
    registrar: vi.fn().mockResolvedValue(undefined),
  };

  const bitacoraService = {
    registrar: vi.fn().mockResolvedValue(undefined),
  };

  const configService = {
    get: vi.fn((clave: string) => {
      if (clave === 'MINUTOS_SESION') return 720;
      if (clave === 'NODE_ENV') return 'test';
      return undefined;
    }),
  };

  const sesionesService = new SesionesService(
    sesionesModel as unknown as SesionesModel,
    configService as unknown as ConfigService,
  );

  const authService = new AuthService(
    usuariosModel as unknown as UsuariosModel,
    sesionesService,
    intentosModel as unknown as IntentosModel,
    bitacoraService as unknown as BitacoraService,
  );

  return { authService, sesionesService, usuariosModel, sesionesModel, intentosModel, bitacoraService };
}

async function esperarErrorNegocio(promesa: Promise<unknown>): Promise<ErrorNegocio> {
  try {
    await promesa;
    throw new Error('Se esperaba ErrorNegocio pero la promesa se resolvió');
  } catch (err) {
    expect(err).toBeInstanceOf(ErrorNegocio);
    return err as ErrorNegocio;
  }
}

describe('AuthService — cambiar la contraseña', () => {
  const CTX_PROPIO: ContextoSolicitud = {
    usuarioId: USUARIO_ID,
    organizacionId: ORG_ID,
    sucursalId: SUC_1_ID,
    sesionId: SESION_ID,
    dispositivoId: null,
    permisos: {},
    ip: null,
    agenteUsuario: null,
  };

  function entorno() {
    const e = crearEntornoAuth();
    e.usuariosModel.buscarPorId.mockResolvedValue(crearUsuario({ debe_cambiar_clave: true }));
    return e;
  }

  it('con la contraseña actual errónea da 401, cuenta el intento y no cambia nada', async () => {
    const { authService, usuariosModel, sesionesModel } = entorno();

    const err = await esperarErrorNegocio(
      authService.cambiarClave(CTX_PROPIO, { claveActual: 'NoEsEsta2026', claveNueva: 'OtraDistinta2027' }, AHORA),
    );

    expect(err).toMatchObject({ codigo: 'CLAVE_ACTUAL_INCORRECTA', estadoHttp: HttpStatus.UNAUTHORIZED });
    expect(usuariosModel.actualizarBloqueoContrasena).toHaveBeenCalledWith(
      USUARIO_ID,
      expect.objectContaining({ intentosFallidos: 1 }),
    );
    expect(usuariosModel.cambiarContrasena).not.toHaveBeenCalled();
    expect(sesionesModel.revocar).not.toHaveBeenCalled();
  });

  it('la nueva tiene que ser distinta de la actual (400)', async () => {
    const { authService, usuariosModel } = entorno();
    const err = await esperarErrorNegocio(
      authService.cambiarClave(CTX_PROPIO, { claveActual: 'ClaveSegura2026', claveNueva: 'ClaveSegura2026' }, AHORA),
    );
    expect(err).toMatchObject({ codigo: 'CLAVE_IGUAL', estadoHttp: HttpStatus.BAD_REQUEST });
    expect(usuariosModel.cambiarContrasena).not.toHaveBeenCalled();
  });

  it('guarda argon2id, quita la obligación y deja solo una sesión nueva', async () => {
    const { authService, usuariosModel, sesionesModel } = entorno();

    const r = await authService.cambiarClave(
      CTX_PROPIO,
      { claveActual: 'ClaveSegura2026', claveNueva: 'OtraDistinta2027' },
      AHORA,
    );

    const hash = usuariosModel.cambiarContrasena.mock.calls[0][1] as string;
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await argon2.verify(hash, 'OtraDistinta2027')).toBe(true);
    expect(sesionesModel.revocar).toHaveBeenCalledWith(SESION_ID, AHORA);
    expect(sesionesModel.crear.mock.calls[0][0]).toMatchObject({ version_sesion: 2, sucursal_id: SUC_1_ID });
    expect(r.token).toBeTruthy();
    expect(r.usuarioActual.usuario.debeCambiarClave).toBe(false);
  });

  it('la nueva exige 10 caracteres con letras y números', () => {
    expect(cambiarClaveSchema.safeParse({ claveActual: 'x', claveNueva: 'Corta2026' }).success).toBe(false);
    expect(cambiarClaveSchema.safeParse({ claveActual: 'x', claveNueva: 'SinNumerosLargos' }).success).toBe(false);
    expect(cambiarClaveSchema.safeParse({ claveActual: 'x', claveNueva: 'Larguisima1' }).success).toBe(true);
  });
});

describe('AuthService — ingreso con contraseña', () => {
  it('ingreso correcto crea sesión (guardando solo sha256 del token), limpia intentos y registra bitácora', async () => {
    const { authService, usuariosModel, sesionesModel, intentosModel, bitacoraService } = crearEntornoAuth();
    usuariosModel.buscarPorCorreo.mockResolvedValue(crearUsuario({ intentos_fallidos: 2 }));

    const resultado = await authService.ingresarConContrasena(
      { correo: 'Encargado@ElJunte.bo', contrasena: 'ClaveSegura2026' },
      META,
      AHORA,
    );

    expect(resultado.token).toBeTruthy();
    expect(resultado.usuarioActual.usuario.id).toBe(USUARIO_ID);
    expect(resultado.usuarioActual.usuario.nombre).toBe('Carlos Mendoza');
    expect(resultado.usuarioActual.sucursal?.id).toBe(SUC_1_ID);
    expect(resultado.usuarioActual.rol?.nombre).toBe('Encargado');
    expect(resultado.usuarioActual.permisos).toEqual({
      'mesas.editar': 'true',
      'descuentos.aplicar': '20',
    });
    expect(JSON.stringify(resultado.usuarioActual)).not.toContain('argon2');

    // En la base solo se guarda sha256(token), nunca el token en claro
    const llamadaSesion = sesionesModel.crear.mock.calls[0][0];
    expect(llamadaSesion.hash_token).toBe(hashTokenSha256(resultado.token));
    expect(llamadaSesion.hash_token).not.toBe(resultado.token);

    expect(usuariosModel.registrarIngresoContrasenaExitoso).toHaveBeenCalledWith(
      USUARIO_ID,
      expect.objectContaining({ intentosFallidos: 0, bloqueadoHasta: null }),
      AHORA,
    );
    expect(intentosModel.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ usuario_id: USUARIO_ID, metodo: 'CONTRASENA', exitoso: true }),
    );
    expect(bitacoraService.registrar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ modulo: 'auth', accion: 'ingreso', sesion_id: SESION_ID }),
    );
  });

  it('clave mala rechaza con 401 genérico, incrementa intentos y registra fallo', async () => {
    const { authService, usuariosModel, sesionesModel, intentosModel, bitacoraService } = crearEntornoAuth();
    usuariosModel.buscarPorCorreo.mockResolvedValue(crearUsuario({ intentos_fallidos: 0 }));

    const err = await esperarErrorNegocio(
      authService.ingresarConContrasena(
        { correo: 'encargado@eljunte.bo', contrasena: 'ClaveIncorrecta99' },
        META,
        AHORA,
      ),
    );

    expect(err.codigo).toBe('CREDENCIALES_INCORRECTAS');
    expect(err.estadoHttp).toBe(HttpStatus.UNAUTHORIZED);
    expect(err.message).toBe('Credenciales incorrectas.');

    expect(sesionesModel.crear).not.toHaveBeenCalled();
    expect(usuariosModel.actualizarBloqueoContrasena).toHaveBeenCalledWith(
      USUARIO_ID,
      expect.objectContaining({
        intentosFallidos: 1,
        nivelBloqueo: 0,
        bloqueadoHasta: null,
        bloqueoPermanente: false,
      }),
    );
    expect(intentosModel.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario_id: USUARIO_ID,
        exitoso: false,
        motivo: 'credenciales_incorrectas',
      }),
    );
    expect(bitacoraService.registrar).toHaveBeenCalledTimes(1);
    expect(bitacoraService.registrar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ modulo: 'auth', accion: 'ingreso_fallido' }),
    );
  });

  it('quinto fallo bloquea la cuenta, pero responde el mismo 401 genérico y registra el bloqueo', async () => {
    const { authService, usuariosModel, sesionesModel, intentosModel, bitacoraService } = crearEntornoAuth();
    usuariosModel.buscarPorCorreo.mockResolvedValue(
      crearUsuario({ intentos_fallidos: 4, nivel_bloqueo: 0 }),
    );

    const err = await esperarErrorNegocio(
      authService.ingresarConContrasena(
        { correo: 'encargado@eljunte.bo', contrasena: 'ClaveIncorrecta99' },
        META,
        AHORA,
      ),
    );

    // Un 423 delataría que el correo existe
    expect(err.codigo).toBe('CREDENCIALES_INCORRECTAS');
    expect(err.estadoHttp).toBe(HttpStatus.UNAUTHORIZED);
    expect(err.message).toBe('Credenciales incorrectas.');

    const cincoMinDespues = new Date(AHORA.getTime() + 5 * 60_000);
    expect(usuariosModel.actualizarBloqueoContrasena).toHaveBeenCalledWith(USUARIO_ID, {
      intentosFallidos: 0,
      nivelBloqueo: 1,
      bloqueadoHasta: cincoMinDespues,
      bloqueoPermanente: false,
    });
    expect(sesionesModel.crear).not.toHaveBeenCalled();
    expect(intentosModel.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ exitoso: false, motivo: 'bloqueo_activado' }),
    );
    expect(bitacoraService.registrar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ modulo: 'auth', accion: 'bloqueo' }),
    );

    // Mientras esté bloqueada, incluso con la clave correcta responde igual y registra el intento
    usuariosModel.buscarPorCorreo.mockResolvedValue(
      crearUsuario({ intentos_fallidos: 0, nivel_bloqueo: 1, bloqueado_hasta: cincoMinDespues }),
    );
    const espiaVerify = vi.spyOn(
      authService as unknown as { verificarHash: (hash: string, texto: string) => Promise<boolean> },
      'verificarHash',
    );
    intentosModel.registrar.mockClear();
    const errMientrasBloqueada = await esperarErrorNegocio(
      authService.ingresarConContrasena(
        { correo: 'encargado@eljunte.bo', contrasena: 'ClaveSegura2026' },
        META,
        new Date(AHORA.getTime() + 60_000),
      ),
    );
    expect(errMientrasBloqueada.codigo).toBe('CREDENCIALES_INCORRECTAS');
    expect(errMientrasBloqueada.estadoHttp).toBe(HttpStatus.UNAUTHORIZED);
    expect(errMientrasBloqueada.message).toBe('Credenciales incorrectas.');
    expect(intentosModel.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ exitoso: false, motivo: 'cuenta_bloqueada' }),
    );
    // Gasta el mismo tiempo de argon2, pero contra el hash ficticio
    expect(espiaVerify).toHaveBeenCalledTimes(1);
    expect(espiaVerify.mock.calls[0][0]).not.toBe(HASH_CLAVE_VALIDA);
    expect(sesionesModel.crear).not.toHaveBeenCalled();
  });

  it('correo inexistente y contraseña errónea dan la misma respuesta; el hash ficticio sí se calcula', async () => {
    const { authService, usuariosModel } = crearEntornoAuth();
    const ingreso = (correo: string) =>
      esperarErrorNegocio(authService.ingresarConContrasena({ correo, contrasena: 'ClaveIncorrecta99' }, META, AHORA));

    usuariosModel.buscarPorCorreo.mockResolvedValue(null);
    const espiaVerify = vi.spyOn(
      authService as unknown as { verificarHash: (hash: string, texto: string) => Promise<boolean> },
      'verificarHash',
    );
    const inexistente = await ingreso('nadie@eljunte.bo');
    const hashFicticio = espiaVerify.mock.calls[0][0];

    usuariosModel.buscarPorCorreo.mockResolvedValue(crearUsuario());
    const erronea = await ingreso('encargado@eljunte.bo');

    expect([inexistente.codigo, inexistente.estadoHttp, inexistente.message]).toEqual([
      erronea.codigo,
      erronea.estadoHttp,
      erronea.message,
    ]);
    // Si el hash ficticio estuviera mal formado, argon2 fallaría al instante sin gastar tiempo
    await expect(argon2.verify(hashFicticio, 'cualquiera')).resolves.toBe(false);
  });

  it('con la organización inactiva responde 403 solo a quien conoce la contraseña', async () => {
    const { authService, usuariosModel, sesionesModel } = crearEntornoAuth();
    usuariosModel.buscarPorCorreo.mockResolvedValue(crearUsuario({ organizacion: { estado: 'INACTIVO' } }));

    const conMala = await esperarErrorNegocio(
      authService.ingresarConContrasena({ correo: 'encargado@eljunte.bo', contrasena: 'mala' }, META, AHORA),
    );
    expect(conMala.estadoHttp).toBe(HttpStatus.UNAUTHORIZED);

    const conBuena = await esperarErrorNegocio(
      authService.ingresarConContrasena(
        { correo: 'encargado@eljunte.bo', contrasena: 'ClaveSegura2026' },
        META,
        AHORA,
      ),
    );
    expect(conBuena.codigo).toBe('ORGANIZACION_INACTIVA');
    expect(conBuena.estadoHttp).toBe(HttpStatus.FORBIDDEN);
    expect(sesionesModel.crear).not.toHaveBeenCalled();
  });

  it('usuario inexistente responde el mismo 401 genérico y ejecuta argon2.verify contra hash falso', async () => {
    const { authService, usuariosModel, intentosModel, sesionesModel } = crearEntornoAuth();
    usuariosModel.buscarPorCorreo.mockResolvedValue(null);
    const espiaVerify = vi.spyOn(
      authService as unknown as { verificarHash: (hash: string, texto: string) => Promise<boolean> },
      'verificarHash',
    );

    const err = await esperarErrorNegocio(
      authService.ingresarConContrasena(
        { correo: 'noexiste@eljunte.bo', contrasena: 'CualquierClave123' },
        META,
        AHORA,
      ),
    );

    expect(err.codigo).toBe('CREDENCIALES_INCORRECTAS');
    expect(err.estadoHttp).toBe(HttpStatus.UNAUTHORIZED);
    expect(err.message).toBe('Credenciales incorrectas.');
    expect(espiaVerify).toHaveBeenCalledTimes(1);
    expect(espiaVerify.mock.calls[0][0]).toMatch(/^\$argon2id\$/);
    await expect(espiaVerify.mock.results[0].value).resolves.toBe(false);
    expect(sesionesModel.crear).not.toHaveBeenCalled();
    expect(intentosModel.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        identificador: 'noexiste@eljunte.bo',
        metodo: 'CONTRASENA',
        exitoso: false,
        motivo: 'usuario_no_encontrado',
      }),
    );

    espiaVerify.mockRestore();
  });
});

describe('AuthService — ingreso con PIN y dispositivo registrado', () => {
  it('rechaza ingreso con PIN si no existe cookie de dispositivo registrada', async () => {
    const { authService, intentosModel } = crearEntornoAuth();

    const err = await esperarErrorNegocio(
      authService.ingresarConPin({ usuarioSucursalId: US_SUC_ID, pin: '1234' }, META, AHORA),
    );

    expect(err.codigo).toBe('DISPOSITIVO_NO_REGISTRADO');
    expect(err.estadoHttp).toBe(HttpStatus.FORBIDDEN);
    expect(intentosModel.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ metodo: 'PIN', exitoso: false, motivo: 'dispositivo_no_registrado' }),
    );
  });

  it('con la organización inactiva no entrega usuarios PIN', async () => {
    const { authService, usuariosModel } = crearEntornoAuth();
    usuariosModel.buscarDispositivoPorHash.mockResolvedValue(crearDispositivo('INACTIVO'));

    const err = await esperarErrorNegocio(authService.listarUsuariosPin('token-dispositivo-valido'));

    expect(err.codigo).toBe('ORGANIZACION_INACTIVA');
    expect(err.estadoHttp).toBe(HttpStatus.FORBIDDEN);
    expect(usuariosModel.listarUsuariosPinPorSucursal).not.toHaveBeenCalled();
  });

  it('permite ingreso con PIN desde dispositivo registrado y bloquea al quinto fallo', async () => {
    const { authService, usuariosModel, sesionesModel } = crearEntornoAuth();
    const dispositivo = crearDispositivo();
    const asignacion: UsuarioSucursalPinFila = {
      id: US_SUC_ID,
      usuario_id: USUARIO_ID,
      sucursal_id: SUC_1_ID,
      hash_pin: HASH_PIN_VALIDO,
      intentos_pin: 0,
      nivel_bloqueo_pin: 0,
      pin_bloqueado_hasta: null,
      estado: 'ACTIVO',
      rol: {
        id: ROL_ID,
        nombre: 'Cajero',
        estado: 'ACTIVO',
        permisos: [{ valor: 'true', permiso: { codigo: 'mesas.abrir' } }],
      },
      sucursal: crearSucursal(),
      usuario: crearUsuario(),
    };

    usuariosModel.buscarDispositivoPorHash.mockResolvedValue(dispositivo);
    usuariosModel.buscarUsuarioSucursalPorId.mockResolvedValue(asignacion);

    const ok = await authService.ingresarConPin(
      { usuarioSucursalId: US_SUC_ID, pin: '1234' },
      { ...META, tokenDispositivo: 'token-dispositivo-valido' },
      AHORA,
    );
    expect(ok.usuarioActual.sucursal?.id).toBe(SUC_1_ID);
    expect(sesionesModel.crear).toHaveBeenCalledWith(
      expect.objectContaining({ metodo: 'PIN', dispositivo_id: DISP_ID, sucursal_id: SUC_1_ID }),
    );

    // Quinto fallo de PIN activa bloqueo en usuario_sucursal
    usuariosModel.buscarUsuarioSucursalPorId.mockResolvedValue({ ...asignacion, intentos_pin: 4 });
    const errBloqueo = await esperarErrorNegocio(
      authService.ingresarConPin(
        { usuarioSucursalId: US_SUC_ID, pin: '9999' },
        { ...META, tokenDispositivo: 'token-dispositivo-valido' },
        AHORA,
      ),
    );
    expect(errBloqueo.codigo).toBe('CUENTA_BLOQUEADA');
    expect(errBloqueo.estadoHttp).toBe(HttpStatus.LOCKED);
    expect(usuariosModel.actualizarBloqueoPin).toHaveBeenCalledWith(
      SUC_1_ID,
      US_SUC_ID,
      expect.objectContaining({ nivelBloqueo: 1, intentosFallidos: 0 }),
    );
  });
});

describe('AuthService — salida y cambio de sucursal', () => {
  it('salir revoca la sesión actual y registra salida en bitácora', async () => {
    const { authService, sesionesModel, bitacoraService } = crearEntornoAuth();
    const ctx: ContextoSolicitud = {
      usuarioId: USUARIO_ID,
      organizacionId: ORG_ID,
      sucursalId: SUC_1_ID,
      sesionId: SESION_ID,
      dispositivoId: null,
      permisos: {},
      ip: META.ip,
      agenteUsuario: META.agenteUsuario,
    };

    await authService.salir(ctx, AHORA);

    expect(sesionesModel.revocar).toHaveBeenCalledWith(SESION_ID, AHORA);
    expect(bitacoraService.registrar).toHaveBeenCalledWith(
      ctx,
      expect.objectContaining({ modulo: 'auth', accion: 'salida', entidad_id: SESION_ID }),
    );
  });

  it('cambiarSucursal rechaza una sucursal sin acceso y permite cambiar a una autorizada', async () => {
    const { authService, usuariosModel, sesionesModel } = crearEntornoAuth();
    const usuarioMulti = crearUsuario({
      sucursales: [
        ...crearUsuario().sucursales,
        {
          id: '01950000-0000-7000-8000-000000000201',
          sucursal_id: SUC_2_ID,
          estado: 'ACTIVO',
          sucursal: crearSucursal(SUC_2_ID, 'NORTE', 'Sucursal Norte'),
          rol: {
            id: ROL_ID,
            nombre: 'Encargado',
            estado: 'ACTIVO',
            permisos: [{ valor: 'true', permiso: { codigo: 'mesas.editar' } }],
          },
        },
      ],
    });
    usuariosModel.buscarPorId.mockResolvedValue(usuarioMulti);

    const ctx: ContextoSolicitud = {
      usuarioId: USUARIO_ID,
      organizacionId: ORG_ID,
      sucursalId: SUC_1_ID,
      sesionId: SESION_ID,
      dispositivoId: DISP_ID,
      permisos: {},
      ip: META.ip,
      agenteUsuario: META.agenteUsuario,
    };

    const errAjena = await esperarErrorNegocio(
      authService.cambiarSucursal(ctx, { sucursalId: '01950000-0000-7000-8000-000000000999' }, AHORA),
    );
    expect(errAjena.codigo).toBe('SIN_ACCESO_SUCURSAL');
    expect(errAjena.estadoHttp).toBe(HttpStatus.FORBIDDEN);

    const cambio = await authService.cambiarSucursal(ctx, { sucursalId: SUC_2_ID }, AHORA);
    expect(cambio.usuarioActual.sucursal?.id).toBe(SUC_2_ID);
    expect(sesionesModel.revocar).toHaveBeenCalledWith(SESION_ID, AHORA);
    // Al cambiar de sucursal no se arrastra el dispositivo de la sucursal anterior
    expect(sesionesModel.crear).toHaveBeenCalledWith(
      expect.objectContaining({ sucursal_id: SUC_2_ID, dispositivo_id: null }),
    );
  });

  it('cambiarSucursal rechaza una sesión PIN sin revocarla ni crear otra', async () => {
    const { authService, usuariosModel, sesionesModel } = crearEntornoAuth();
    usuariosModel.buscarPorId.mockResolvedValue(crearUsuario());
    sesionesModel.buscarResumenPorId.mockResolvedValue({ id: SESION_ID, metodo: 'PIN' });

    const err = await esperarErrorNegocio(
      authService.cambiarSucursal(
        {
          usuarioId: USUARIO_ID,
          organizacionId: ORG_ID,
          sucursalId: SUC_1_ID,
          sesionId: SESION_ID,
          dispositivoId: DISP_ID,
          permisos: {},
          ip: META.ip,
          agenteUsuario: META.agenteUsuario,
        },
        { sucursalId: SUC_2_ID },
        AHORA,
      ),
    );

    expect(err.estadoHttp).toBe(HttpStatus.FORBIDDEN);
    expect(err.message).toBe('Para cambiar de sucursal ingresa con tu correo');
    expect(sesionesModel.revocar).not.toHaveBeenCalled();
    expect(sesionesModel.crear).not.toHaveBeenCalled();
  });
});

describe('SesionesService — validación deslizante y sesión vencida', () => {
  function crearSesionFila(cambios: Partial<SesionConRelaciones> = {}): SesionConRelaciones {
    return {
      id: SESION_ID,
      usuario_id: USUARIO_ID,
      sucursal_id: SUC_1_ID,
      dispositivo_id: null,
      metodo: 'CONTRASENA',
      version_sesion: 1,
      creada_en: new Date(AHORA.getTime() - 10 * 60_000),
      ultima_actividad_en: new Date(AHORA.getTime() - 2 * 60_000),
      expira_en: new Date(AHORA.getTime() + 718 * 60_000),
      revocada_en: null,
      usuario: {
        id: USUARIO_ID,
        organizacion_id: ORG_ID,
        correo: 'encargado@eljunte.bo',
        estado: 'ACTIVO',
        eliminado_en: null,
        es_propietario: false,
        es_admin_plataforma: false,
        debe_cambiar_clave: false,
        bloqueo_permanente: false,
        version_sesion: 1,
        organizacion: { estado: 'ACTIVO' },
        persona: { nombres: 'Carlos', apellidos: 'Mendoza' },
        sucursales: [
          {
            id: US_SUC_ID,
            sucursal_id: SUC_1_ID,
            estado: 'ACTIVO',
            rol: {
              id: ROL_ID,
              nombre: 'Encargado',
              estado: 'ACTIVO',
              permisos: [{ valor: 'true', permiso: { codigo: 'mesas.editar' } }],
            },
          },
        ],
      },
      sucursal: crearSucursal(),
      dispositivo: null,
      ...cambios,
    };
  }

  it('rechaza una sesión vencida y no actualiza actividad', async () => {
    const { sesionesService, sesionesModel } = crearEntornoAuth();
    sesionesModel.buscarPorHashToken.mockResolvedValue(
      crearSesionFila({ expira_en: new Date(AHORA.getTime() - 1000) }),
    );

    const resultado = await sesionesService.validar('token-vencido', AHORA);

    expect(resultado).toBeNull();
    expect(sesionesModel.actualizarActividad).not.toHaveBeenCalled();
  });

  it('invalida si cambia version_sesion, está revocada o el usuario está inactivo', async () => {
    const { sesionesService, sesionesModel } = crearEntornoAuth();

    sesionesModel.buscarPorHashToken.mockResolvedValue(crearSesionFila({ version_sesion: 1, usuario: { ...crearSesionFila().usuario, version_sesion: 2 } }));
    expect(await sesionesService.validar('token-viejo', AHORA)).toBeNull();

    sesionesModel.buscarPorHashToken.mockResolvedValue(crearSesionFila({ revocada_en: new Date(AHORA.getTime() - 5000) }));
    expect(await sesionesService.validar('token-revocado', AHORA)).toBeNull();

    sesionesModel.buscarPorHashToken.mockResolvedValue(
      crearSesionFila({ usuario: { ...crearSesionFila().usuario, estado: 'INACTIVO' } }),
    );
    expect(await sesionesService.validar('token-inactivo', AHORA)).toBeNull();
  });

  it('el bloqueo por intentos fallidos no corta las sesiones ya abiertas', async () => {
    const { sesionesService, sesionesModel } = crearEntornoAuth();
    sesionesModel.buscarPorHashToken.mockResolvedValue(
      crearSesionFila({ usuario: { ...crearSesionFila().usuario, bloqueo_permanente: true } }),
    );

    expect(await sesionesService.validar('token-ok', AHORA)).not.toBeNull();
  });

  it('una sesión PIN sin dispositivo es inválida; con su dispositivo activo vale', async () => {
    const { sesionesService, sesionesModel } = crearEntornoAuth();

    sesionesModel.buscarPorHashToken.mockResolvedValue(crearSesionFila({ metodo: 'PIN', dispositivo_id: null }));
    expect(await sesionesService.validar('token-pin-suelto', AHORA)).toBeNull();

    sesionesModel.buscarPorHashToken.mockResolvedValue(
      crearSesionFila({
        metodo: 'PIN',
        dispositivo_id: DISP_ID,
        dispositivo: { id: DISP_ID, sucursal_id: SUC_1_ID, estado: 'ACTIVO' },
      }),
    );
    expect(await sesionesService.validar('token-pin', AHORA)).not.toBeNull();
  });

  it('informa organización inactiva y cambio de clave pendiente, y puede validar sin renovar', async () => {
    const { sesionesService, sesionesModel } = crearEntornoAuth();
    sesionesModel.buscarPorHashToken.mockResolvedValue(
      crearSesionFila({
        usuario: { ...crearSesionFila().usuario, debe_cambiar_clave: true, organizacion: { estado: 'INACTIVO' } },
      }),
    );

    const sesion = await sesionesService.validar('token-ok', AHORA, { renovar: false });

    expect(sesion).toMatchObject({ debeCambiarClave: true, organizacionActiva: false, renovada: false });
    expect(sesionesModel.actualizarActividad).not.toHaveBeenCalled();
  });

  it('renueva la ventana deslizante como máximo una vez por minuto', async () => {
    const { sesionesService, sesionesModel } = crearEntornoAuth();

    // Menos de 1 min desde última actividad -> no escribe en base
    sesionesModel.buscarPorHashToken.mockResolvedValue(
      crearSesionFila({ ultima_actividad_en: new Date(AHORA.getTime() - 30_000) }),
    );
    const reciente = await sesionesService.validar('token-ok', AHORA);
    expect(reciente?.renovada).toBe(false);
    expect(sesionesModel.actualizarActividad).not.toHaveBeenCalled();

    // Más de 1 min -> actualiza actividad y nueva expiración
    sesionesModel.buscarPorHashToken.mockResolvedValue(
      crearSesionFila({ ultima_actividad_en: new Date(AHORA.getTime() - 90_000) }),
    );
    const renovada = await sesionesService.validar('token-ok', AHORA);
    expect(renovada?.renovada).toBe(true);
    expect(renovada?.permisos).toEqual({ 'mesas.editar': 'true' });
    expect(sesionesModel.actualizarActividad).toHaveBeenCalledWith(
      SESION_ID,
      AHORA,
      new Date(AHORA.getTime() + 720 * 60_000),
    );
  });
});

describe('PermisosGuard', () => {
  function crearContextoEjecucion(req: Partial<SolicitudAutenticada>): ExecutionContext {
    return {
      getType: () => 'http',
      getHandler: () => (() => undefined),
      getClass: () => class {},
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as unknown as ExecutionContext;
  }

  it('devuelve 403 SIN_PERMISO si falta el permiso o vale false, y deja pasar siempre al propietario', () => {
    const reflector = {
      getAllAndOverride: vi.fn((clave: string) =>
        clave === 'taco:auth:requiere' ? 'mesas.editar' : false,
      ),
    } as unknown as Reflector;
    const guard = new PermisosGuard(reflector);

    const ctxBase: ContextoSolicitud = {
      usuarioId: USUARIO_ID,
      organizacionId: ORG_ID,
      sucursalId: SUC_1_ID,
      sesionId: SESION_ID,
      dispositivoId: null,
      permisos: { 'mesas.editar': 'false' },
      ip: null,
      agenteUsuario: null,
    };

    expect(() => guard.canActivate(crearContextoEjecucion({ contexto: ctxBase, esPropietario: false }))).toThrowError(
      ErrorNegocio,
    );
    try {
      guard.canActivate(crearContextoEjecucion({ contexto: ctxBase, esPropietario: false }));
    } catch (err) {
      expect((err as ErrorNegocio).codigo).toBe('SIN_PERMISO');
      expect((err as ErrorNegocio).estadoHttp).toBe(HttpStatus.FORBIDDEN);
    }

    // Propietario pasa siempre
    expect(guard.canActivate(crearContextoEjecucion({ contexto: ctxBase, esPropietario: true }))).toBe(true);

    // Usuario con permiso vigente pasa
    expect(
      guard.canActivate(
        crearContextoEjecucion({
          contexto: { ...ctxBase, permisos: { 'mesas.editar': 'true' } },
          esPropietario: false,
        }),
      ),
    ).toBe(true);
  });
});

describe('Bloqueo concurrente atómico (SELECT ... FOR UPDATE)', () => {
  /** Crea un candado en cola equivalente al bloqueo de fila `FOR UPDATE` de PostgreSQL. */
  function crearMutexFila() {
    let cola: Promise<void> = Promise.resolve();
    return async function ejecutarConBloqueo<T>(fn: () => Promise<T>): Promise<T> {
      const anterior = cola;
      let liberar!: () => void;
      cola = new Promise<void>((r) => {
        liberar = r;
      });
      await anterior;
      try {
        return await fn();
      } finally {
        liberar();
      }
    };
  }

  it('20 intentos simultáneos con clave mala bloquean al usuario en nivel 1 y nunca cuentan más de 5 fallos por nivel', { timeout: 20_000 }, async () => {
    const { authService, usuariosModel, sesionesModel, intentosModel } = crearEntornoAuth();
    const filaUsuario = crearUsuario({
      intentos_fallidos: 0,
      nivel_bloqueo: 0,
      bloqueado_hasta: null,
      bloqueo_permanente: false,
    });
    const estadoEnBase: EstadoBloqueo = {
      intentosFallidos: 0,
      nivelBloqueo: 0,
      bloqueadoHasta: null,
      bloqueoPermanente: false,
    };

    const conCandado = crearMutexFila();
    let escriturasFallo = 0;

    usuariosModel.buscarPorCorreo.mockImplementation(async () => ({
      ...filaUsuario,
      intentos_fallidos: estadoEnBase.intentosFallidos,
      nivel_bloqueo: estadoEnBase.nivelBloqueo,
      bloqueado_hasta: estadoEnBase.bloqueadoHasta,
      bloqueo_permanente: estadoEnBase.bloqueoPermanente,
    }));

    usuariosModel.conBloqueoUsuario.mockImplementation(async (_usuarioId, fn) =>
      conCandado(async () =>
        fn({ ...estadoEnBase }, async (nuevo) => {
          escriturasFallo += 1;
          Object.assign(estadoEnBase, nuevo);
        }),
      ),
    );

    const resultados = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        authService.ingresarConContrasena(
          { correo: 'encargado@eljunte.bo', contrasena: 'ClaveMalaEnParalelo' },
          META,
          AHORA,
        ),
      ),
    );

    const errores = resultados.map((r) => {
      expect(r.status).toBe('rejected');
      return (r as PromiseRejectedResult).reason as ErrorNegocio;
    });

    // Hacia fuera las 20 respuestas son iguales; por dentro solo 5 cuentan como fallo
    expect(errores.filter((e) => e.estadoHttp === HttpStatus.UNAUTHORIZED)).toHaveLength(20);
    const motivos = intentosModel.registrar.mock.calls.map((c) => c[0].motivo);
    expect(motivos.filter((m) => m === 'credenciales_incorrectas')).toHaveLength(4);
    expect(motivos.filter((m) => m === 'bloqueo_activado')).toHaveLength(1);
    expect(motivos.filter((m) => m === 'cuenta_bloqueada')).toHaveLength(15);
    expect(escriturasFallo).toBe(5);
    expect(estadoEnBase.nivelBloqueo).toBe(1);
    expect(estadoEnBase.intentosFallidos).toBe(0);
    expect(estadoEnBase.bloqueadoHasta).toEqual(new Date(AHORA.getTime() + 5 * 60_000));
    expect(estadoEnBase.bloqueoPermanente).toBe(false);
    expect(sesionesModel.crear).not.toHaveBeenCalled();

    // Tras vencer el bloqueo de 5 min, otra ráfaga de 20 intentos solo sube a nivel 2 (nunca >5 fallos por nivel)
    const despuesDeBloqueo = new Date(AHORA.getTime() + 6 * 60_000);
    escriturasFallo = 0;

    await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        authService.ingresarConContrasena(
          { correo: 'encargado@eljunte.bo', contrasena: 'OtraClaveMala' },
          META,
          despuesDeBloqueo,
        ),
      ),
    );

    expect(escriturasFallo).toBe(5);
    expect(estadoEnBase.nivelBloqueo).toBe(2);
    expect(estadoEnBase.intentosFallidos).toBe(0);
    expect(estadoEnBase.bloqueadoHasta).toEqual(new Date(despuesDeBloqueo.getTime() + 15 * 60_000));
  });

  it('20 intentos simultáneos con PIN malo bloquean usuario_sucursal en nivel 1 con máximo 5 fallos', async () => {
    const { authService, usuariosModel } = crearEntornoAuth();
    const dispositivo = crearDispositivo();
    const asignacionBase: UsuarioSucursalPinFila = {
      id: US_SUC_ID,
      usuario_id: USUARIO_ID,
      sucursal_id: SUC_1_ID,
      hash_pin: HASH_PIN_VALIDO,
      intentos_pin: 0,
      nivel_bloqueo_pin: 0,
      pin_bloqueado_hasta: null,
      estado: 'ACTIVO',
      rol: { id: ROL_ID, nombre: 'Cajero', estado: 'ACTIVO', permisos: [] },
      sucursal: crearSucursal(),
      usuario: crearUsuario(),
    };
    const estadoPin: EstadoBloqueo = {
      intentosFallidos: 0,
      nivelBloqueo: 0,
      bloqueadoHasta: null,
      bloqueoPermanente: false,
    };

    const conCandado = crearMutexFila();
    let escriturasPin = 0;

    usuariosModel.buscarDispositivoPorHash.mockResolvedValue(dispositivo);
    usuariosModel.buscarUsuarioSucursalPorId.mockResolvedValue(asignacionBase);
    usuariosModel.conBloqueoUsuarioSucursal.mockImplementation(async (_sucId, _usId, fn) =>
      conCandado(async () =>
        fn({ ...estadoPin }, async (nuevo) => {
          escriturasPin += 1;
          Object.assign(estadoPin, nuevo);
        }),
      ),
    );

    const resultados = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        authService.ingresarConPin(
          { usuarioSucursalId: US_SUC_ID, pin: '9999' },
          { ...META, tokenDispositivo: 'token-dispositivo-valido' },
          AHORA,
        ),
      ),
    );

    const errores = resultados.map((r) => (r as PromiseRejectedResult).reason as ErrorNegocio);
    expect(errores.filter((e) => e.estadoHttp === HttpStatus.UNAUTHORIZED)).toHaveLength(4);
    expect(errores.filter((e) => e.estadoHttp === HttpStatus.LOCKED)).toHaveLength(16);
    expect(escriturasPin).toBe(5);
    expect(estadoPin.nivelBloqueo).toBe(1);
    expect(estadoPin.intentosFallidos).toBe(0);
  });

  it('UsuariosModel ejecuta SELECT ... FOR UPDATE dentro de $transaction para usuario y usuario_sucursal', async () => {
    const consultasSql: string[] = [];
    const txMock = {
      $queryRaw: vi.fn(async (strings: TemplateStringsArray) => {
        const sql = strings.join(' ? ');
        consultasSql.push(sql);
        if (sql.includes('FROM usuario_sucursal')) {
          return [
            {
              intentos_pin: 2,
              nivel_bloqueo_pin: 0,
              pin_bloqueado_hasta: null,
              bloqueo_permanente: false,
            },
          ];
        }
        return [
          {
            intentos_fallidos: 1,
            nivel_bloqueo: 0,
            bloqueado_hasta: null,
            bloqueo_permanente: false,
          },
        ];
      }),
      usuario: { update: vi.fn().mockResolvedValue(undefined) },
      usuarioSucursal: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      dispositivo: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };

    const prismaMock = {
      $transaction: vi.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    };

    const model = new UsuariosModel(prismaMock as unknown as PrismaService);

    await model.conBloqueoUsuario(USUARIO_ID, async (estado, guardar) => {
      expect(estado.intentosFallidos).toBe(1);
      await guardar({ ...estado, intentosFallidos: 2 });
    });

    await model.conBloqueoUsuarioSucursal(SUC_1_ID, US_SUC_ID, async (estado, guardar) => {
      expect(estado.intentosFallidos).toBe(2);
      await guardar({ ...estado, intentosFallidos: 3 });
    });

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(2);
    expect(consultasSql[0]).toContain('FROM usuario');
    expect(consultasSql[0]).toContain('FOR UPDATE');
    expect(consultasSql[1]).toContain('FROM usuario_sucursal');
    expect(consultasSql[1]).toContain('sucursal_id');
    expect(consultasSql[1]).toContain('FOR UPDATE');
  });
});
