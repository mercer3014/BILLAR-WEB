import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  actualizarMesaEstrictoSchema,
  crearMesaEstrictoSchema,
  ordenarMesasEstrictoSchema,
} from '../../src/controllers/mesas.controller.js';
import type { PrismaService } from '../../src/database/prisma.service.js';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import { MesasModel, type OcupacionMesa } from '../../src/models/mesas.model.js';
import { ValidacionZod } from '../../src/pipes/validacion-zod.pipe.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { MesasService } from '../../src/services/mesas.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const MESA_ID = '01950000-0000-7000-8000-000000000600';
const TARIFA_ID = '01950000-0000-7000-8000-000000000700';
const OTRO_ID = '01950000-0000-7000-8000-000000000999';

const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000100',
  organizacionId: ORG_ID,
  sucursalId: SUC_ID,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'mesas.editar': 'true' },
  esPropietario: false,
  ip: null,
  agenteUsuario: null,
};

const LIBRE: OcupacionMesa = { cuentaAbierta: false, partidaEnCurso: false, tieneHistorial: false };

function crearEntorno(ocupacion: Partial<OcupacionMesa> = {}) {
  const mesa = { id: MESA_ID, codigo: '7', nombre: 'Pool 7', estado_fisico: 'ACTIVA', tarifa: { id: TARIFA_ID } };
  const operaciones = {
    actualizarConVersion: vi.fn().mockResolvedValue(true),
    eliminarLogico: vi.fn().mockResolvedValue(undefined),
  };
  const modelo = {
    buscarPorId: vi.fn().mockResolvedValue(mesa),
    existeCodigo: vi.fn().mockResolvedValue(false),
    existeZona: vi.fn().mockResolvedValue(true),
    existeTarifa: vi.fn().mockResolvedValue(true),
    existeTipoMesa: vi.fn().mockResolvedValue(true),
    existeImagen: vi.fn().mockResolvedValue(true),
    crear: vi.fn().mockResolvedValue(mesa),
    actualizarConVersion: vi.fn().mockResolvedValue(mesa),
    conMesaBloqueada: vi.fn(async (_s: string, _id: string, fn) => fn({ ...LIBRE, ...ocupacion }, operaciones)),
  };
  const servicio = new MesasService(
    modelo as unknown as MesasModel,
    { registrar: vi.fn() } as unknown as BitacoraService,
    { emitir: vi.fn() } as unknown as EventosGateway,
  );
  return { servicio, modelo, operaciones };
}

describe('MesasService — cambiar la tarifa exige tarifas.editar', () => {
  it('con solo mesas.editar no puede cambiar ni quitar la tarifa', async () => {
    for (const tarifaId of [OTRO_ID, null]) {
      const { servicio, modelo } = crearEntorno();
      await expect(servicio.actualizar(CTX, MESA_ID, { version: 1, tarifaId })).rejects.toMatchObject({
        codigo: 'SIN_PERMISO',
        estadoHttp: HttpStatus.FORBIDDEN,
      });
      expect(modelo.actualizarConVersion).not.toHaveBeenCalled();
    }
  });

  it('sí puede si reenvía la misma tarifa, tiene tarifas.editar o es propietario', async () => {
    const casos: Array<[ContextoSolicitud, string]> = [
      [CTX, TARIFA_ID],
      [{ ...CTX, permisos: { 'mesas.editar': 'true', 'tarifas.editar': 'true' } }, OTRO_ID],
      [{ ...CTX, permisos: {}, esPropietario: true }, OTRO_ID],
    ];
    for (const [ctx, tarifaId] of casos) {
      const { servicio, modelo } = crearEntorno();
      await servicio.actualizar(ctx, MESA_ID, { version: 1, tarifaId });
      expect(modelo.actualizarConVersion).toHaveBeenCalled();
    }
  });
});

describe('MesasService — crear una mesa con tarifa exige tarifas.editar', () => {
  const nueva = { codigo: 'X', nombre: 'X', tipoMesaId: OTRO_ID, colorInsignia: '#000000' };

  it('con solo mesas.editar da 403 y no crea nada', async () => {
    const { servicio, modelo } = crearEntorno();
    await expect(servicio.crear(CTX, { ...nueva, tarifaId: TARIFA_ID })).rejects.toMatchObject({
      codigo: 'SIN_PERMISO',
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    expect(modelo.crear).not.toHaveBeenCalled();
  });

  it('sin tarifa sí puede; con tarifas.editar puede asignarla', async () => {
    const sinTarifa = crearEntorno();
    await sinTarifa.servicio.crear(CTX, nueva);
    expect(sinTarifa.modelo.crear).toHaveBeenCalled();

    const conPermiso = crearEntorno();
    const ctx = { ...CTX, permisos: { 'mesas.editar': 'true', 'tarifas.editar': 'true' } };
    await conPermiso.servicio.crear(ctx, { ...nueva, tarifaId: TARIFA_ID });
    expect(conPermiso.modelo.crear).toHaveBeenCalled();
  });
});

describe('MesasService — referencias de otra sucursal u organización', () => {
  const casos = [
    ['zonaId', 'existeZona', SUC_ID],
    ['tarifaId', 'existeTarifa', SUC_ID],
    ['tipoMesaId', 'existeTipoMesa', ORG_ID],
    ['imagenId', 'existeImagen', ORG_ID],
  ] as const;
  const propietario = { ...CTX, esPropietario: true };

  it.each(casos)('%s ajeno → 422 al crear y al editar', async (campo, comprobacion, ambito) => {
    const { servicio, modelo } = crearEntorno();
    modelo[comprobacion].mockResolvedValue(false);
    const error = { codigo: 'REFERENCIA_INVALIDA', estadoHttp: HttpStatus.UNPROCESSABLE_ENTITY };

    // Propietario: asignar tarifa exige permiso y aquí se prueba la referencia
    await expect(
      servicio.crear(propietario, { codigo: 'X', nombre: 'X', tipoMesaId: TARIFA_ID, colorInsignia: '#000000', [campo]: OTRO_ID }),
    ).rejects.toMatchObject(error);
    await expect(servicio.actualizar(propietario, MESA_ID, { version: 1, [campo]: OTRO_ID })).rejects.toMatchObject(error);

    expect(modelo[comprobacion]).toHaveBeenCalledWith(ambito, OTRO_ID);
    expect(modelo.crear).not.toHaveBeenCalled();
    expect(modelo.actualizarConVersion).not.toHaveBeenCalled();
  });
});

describe('MesasService — mesas con algo pendiente', () => {
  it('no borra una mesa con cuenta abierta (409), aunque no tenga partidas', async () => {
    const { servicio, operaciones } = crearEntorno({ cuentaAbierta: true });
    await expect(servicio.eliminar(CTX, MESA_ID)).rejects.toMatchObject({
      codigo: 'MESA_CON_CUENTA_ABIERTA',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(operaciones.eliminarLogico).not.toHaveBeenCalled();
  });

  it('borra una mesa libre y sin historial', async () => {
    const { servicio, operaciones } = crearEntorno();
    await servicio.eliminar(CTX, MESA_ID);
    expect(operaciones.eliminarLogico).toHaveBeenCalled();
  });

  it.each(['INACTIVA', 'MANTENIMIENTO'] as const)('no pasa a %s con una partida en curso (409)', async (estadoFisico) => {
    const { servicio, modelo, operaciones } = crearEntorno({ partidaEnCurso: true, tieneHistorial: true });
    await expect(servicio.actualizar(CTX, MESA_ID, { version: 1, estadoFisico })).rejects.toMatchObject({
      codigo: 'MESA_CON_PARTIDA',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(operaciones.actualizarConVersion).not.toHaveBeenCalled();
    expect(modelo.actualizarConVersion).not.toHaveBeenCalled();
  });

  it('no desactiva una mesa con cuenta abierta; libre sí, dentro de la transacción bloqueada', async () => {
    const ocupada = crearEntorno({ cuentaAbierta: true });
    await expect(ocupada.servicio.actualizar(CTX, MESA_ID, { version: 1, estadoFisico: 'INACTIVA' })).rejects.toMatchObject({
      estadoHttp: HttpStatus.CONFLICT,
    });

    const libre = crearEntorno({ tieneHistorial: true });
    await libre.servicio.actualizar(CTX, MESA_ID, { version: 3, estadoFisico: 'INACTIVA' });
    expect(libre.operaciones.actualizarConVersion).toHaveBeenCalledWith(
      3,
      expect.objectContaining({ estado_fisico: 'INACTIVA' }),
    );
  });

  it('el modelo bloquea la fila FOR UPDATE antes de contar, filtrando por sucursal', async () => {
    const pasos: string[] = [];
    const cuentaCount = vi.fn(async () => (pasos.push('cuenta'), 1));
    const sesionCount = vi.fn(async () => (pasos.push('sesion'), 0));
    const tx = {
      $queryRaw: vi.fn(async (partes: TemplateStringsArray) => (pasos.push(partes.join('?')), [])),
      cuenta: { count: cuentaCount },
      sesionMesa: { count: sesionCount },
    };
    const prisma = { $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)) };

    const ocupacion = await new MesasModel(prisma as unknown as PrismaService).conMesaBloqueada(
      SUC_ID,
      MESA_ID,
      async (o) => o,
    );

    expect(pasos[0]).toContain('FOR UPDATE');
    expect(ocupacion).toEqual({ cuentaAbierta: true, partidaEnCurso: false, tieneHistorial: false });
    expect(cuentaCount).toHaveBeenCalledWith({ where: expect.objectContaining({ sucursal_id: SUC_ID, estado: 'ABIERTA' }) });
    expect(sesionCount).toHaveBeenCalledWith({ where: expect.objectContaining({ sucursal_id: SUC_ID, mesa_id: MESA_ID }) });
  });
});

describe('Esquemas HTTP de mesas', () => {
  it('un PATCH parcial no inventa campos (el color no se toca); al crear sí hay color por defecto', () => {
    expect(actualizarMesaEstrictoSchema.parse({ version: 1, tarifaId: TARIFA_ID })).toStrictEqual({
      version: 1,
      tarifaId: TARIFA_ID,
    });
    expect(actualizarMesaEstrictoSchema.parse({ version: 1, colorInsignia: '#8B1E1E' }).colorInsignia).toBe('#8B1E1E');
    expect(crearMesaEstrictoSchema.parse({ codigo: 'A', nombre: 'A', tipoMesaId: OTRO_ID }).colorInsignia).toBe('#0B0B0B');
  });

  it('el servicio no envía color si el PATCH no lo trae y permite borrar el recorte con null', async () => {
    const { servicio, modelo } = crearEntorno();
    await servicio.actualizar(CTX, MESA_ID, actualizarMesaEstrictoSchema.parse({ version: 1, nombre: 'Otra' }));
    const sinRecorte = modelo.actualizarConVersion.mock.calls[0][3];
    expect(sinRecorte.color_insignia).toBeUndefined();
    expect(sinRecorte.recorte_imagen).toBeUndefined();

    await servicio.actualizar(CTX, MESA_ID, { version: 1, recorteImagen: null });
    expect(modelo.actualizarConVersion.mock.calls[1][3].recorte_imagen).toBeDefined();
  });

  it.each([
    [actualizarMesaEstrictoSchema, { version: 99_999_999_999 }],
    [actualizarMesaEstrictoSchema, { version: 2_147_483_648 }],
    [ordenarMesasEstrictoSchema, { orden: [{ id: MESA_ID, orden: 99_999_999_999 }] }],
  ])('un entero fuera de rango da 400 (caso %#)', (esquema, cuerpo) => {
    let error: unknown;
    try {
      new ValidacionZod<unknown>(esquema).transform(cuerpo);
    } catch (err) {
      error = err;
    }
    expect((error as { getStatus(): number }).getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });
});
