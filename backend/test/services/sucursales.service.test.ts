import { HttpStatus } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { TOLERANCIA_ARQUEO_POR_DEFECTO, type DatosSucursal } from '@taco/shared';
import type { IntentosModel } from '../../src/models/intentos.model.js';
import type { SesionesModel } from '../../src/models/sesiones.model.js';
import {
  SucursalesModel,
  type AltaSucursal,
  type ResultadoAlta,
  type SucursalDatosFila,
} from '../../src/models/sucursales.model.js';
import type { UsuariosModel, SucursalActivaFila, UsuarioAuthFila } from '../../src/models/usuarios.model.js';
import { AuthService } from '../../src/services/auth.service.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { SesionesService } from '../../src/services/sesiones.service.js';
import { planAlta, SucursalesService } from '../../src/services/sucursales.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const NUEVA_ID = '01950000-0000-7000-8000-000000000030';
const DUENO_ID = '01950000-0000-7000-8000-000000000100';
const SESION_ID = '01950000-0000-7000-8000-000000000500';

const DATOS: DatosSucursal = {
  codigo: 'NOR',
  nombre: 'Sucursal Norte',
  direccion: 'Av. Banzer 100',
  ciudad: 'Santa Cruz',
  telefono: '3 336-4521',
};

const CTX_DUENO: ContextoSolicitud = {
  usuarioId: DUENO_ID,
  organizacionId: ORG_ID,
  sucursalId: SUC_ID,
  sesionId: SESION_ID,
  dispositivoId: null,
  permisos: { 'sucursales.gestionar': 'true' },
  esPropietario: true,
  ip: null,
  agenteUsuario: null,
};

const CTX_ENCARGADO: ContextoSolicitud = { ...CTX_DUENO, esPropietario: false, usuarioId: '01950000-0000-7000-8000-000000000101' };

function fila(id: string, codigo: string, nombre: string): SucursalActivaFila {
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

function servicioCon(modelo: Partial<SucursalesModel>, bitacora = { registrar: vi.fn().mockResolvedValue(undefined) }) {
  return {
    servicio: new SucursalesService(
      modelo as SucursalesModel,
      bitacora as unknown as BitacoraService,
      { emitir: vi.fn() } as unknown as EventosGateway,
    ),
    bitacora,
  };
}

describe('plan de alta de sucursal', () => {
  it('incluye caja de mostrador, tolerancia Bs 5, corte 06:00, ticket, correlativos, zona General y rol Dueño', () => {
    const plan = planAlta(DATOS);
    expect(plan).toMatchObject({
      codigo: 'NOR',
      toleranciaArqueo: TOLERANCIA_ARQUEO_POR_DEFECTO,
      corteJornada: '06:00',
      zonaNombre: 'General',
      cajaCodigo: '099',
      cajaNombre: 'Caja de mostrador',
      rolNombre: 'Dueño',
      correlativos: ['CUENTA', 'TICKET', 'TURNO', 'COMPRA'],
      ticket: { anchoPapel: 'MM80', mostrarDocumento: true, abrirGaveta: true, imprimirAlCobrar: true },
    });
    expect(TOLERANCIA_ARQUEO_POR_DEFECTO).toBe(5);
  });
});

describe('SucursalesService — administrar sucursales', () => {
  it('el encargado recibe 403 y no se escribe nada', async () => {
    const modelo = {
      crearCompleta: vi.fn(),
      resumen: vi.fn(),
      actualizarDatos: vi.fn(),
      desactivar: vi.fn(),
    };
    const { servicio } = servicioCon(modelo);

    await expect(servicio.listar(CTX_ENCARGADO)).rejects.toMatchObject({
      estadoHttp: HttpStatus.FORBIDDEN,
      codigo: 'SOLO_PROPIETARIO',
    });
    await expect(servicio.crear(CTX_ENCARGADO, DATOS)).rejects.toMatchObject({ estadoHttp: HttpStatus.FORBIDDEN });
    await expect(servicio.actualizarDatos(CTX_ENCARGADO, SUC_ID, DATOS)).rejects.toMatchObject({
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    await expect(servicio.desactivar(CTX_ENCARGADO, SUC_ID)).rejects.toMatchObject({ estadoHttp: HttpStatus.FORBIDDEN });
    expect(modelo.crearCompleta).not.toHaveBeenCalled();
    expect(modelo.desactivar).not.toHaveBeenCalled();
  });

  it('código duplicado → 409 y no registra bitácora', async () => {
    const modelo = {
      crearCompleta: vi.fn().mockResolvedValue({ ok: false, motivo: 'CODIGO_DUPLICADO' } satisfies ResultadoAlta),
    };
    const { servicio, bitacora } = servicioCon(modelo);

    await expect(servicio.crear(CTX_DUENO, DATOS)).rejects.toMatchObject({
      estadoHttp: HttpStatus.CONFLICT,
      codigo: 'CODIGO_DUPLICADO',
    });
    expect(bitacora.registrar).not.toHaveBeenCalled();
  });

  it('desactivar con turno abierto → 409', async () => {
    const modelo = {
      desactivar: vi.fn().mockResolvedValue({ ok: false, motivo: 'TURNO_ABIERTO' }),
    };
    const { servicio, bitacora } = servicioCon(modelo);

    await expect(servicio.desactivar(CTX_DUENO, SUC_ID)).rejects.toMatchObject({
      estadoHttp: HttpStatus.CONFLICT,
      codigo: 'TURNO_ABIERTO',
    });
    expect(bitacora.registrar).not.toHaveBeenCalled();
  });

  it('la sucursal nueva queda activa y el dueño puede cambiar a ella', async () => {
    const activas: SucursalActivaFila[] = [fila(SUC_ID, 'CEN', 'Sucursal Centro')];
    const modelo = {
      crearCompleta: vi.fn(async (_org: string, usuarioId: string, alta: AltaSucursal): Promise<ResultadoAlta> => {
        const sucursal: SucursalDatosFila = {
          id: NUEVA_ID,
          codigo: alta.codigo,
          nombre: alta.nombre,
          direccion: alta.direccion,
          ciudad: alta.ciudad,
          telefono: alta.telefono,
        };
        activas.push(fila(sucursal.id, sucursal.codigo, sucursal.nombre));
        expect(usuarioId).toBe(DUENO_ID);
        expect(alta.rolNombre).toBe('Dueño');
        expect(alta.toleranciaArqueo).toBe(5);
        return { ok: true, sucursal };
      }),
    };
    const { servicio } = servicioCon(modelo);
    const creada = await servicio.crear(CTX_DUENO, DATOS);
    expect(creada.id).toBe(NUEVA_ID);
    expect(activas.map((s) => s.estado)).toEqual(['ACTIVO', 'ACTIVO']);

    const usuariosModel = {
      buscarPorId: vi.fn().mockResolvedValue({
        id: DUENO_ID,
        organizacion_id: ORG_ID,
        correo: 'dueno@eljunte.demo',
        es_propietario: true,
        es_admin_plataforma: false,
        estado: 'ACTIVO',
        eliminado_en: null,
        debe_cambiar_clave: false,
        version_sesion: 1,
        persona: { nombres: 'Alex', apellidos: 'Cerezo' },
        sucursales: [],
      } as unknown as UsuarioAuthFila),
      listarSucursalesActivasOrganizacion: vi.fn(async () => activas),
    };
    const sesionesModel = {
      buscarResumenPorId: vi.fn().mockResolvedValue({ id: SESION_ID, metodo: 'CONTRASENA' }),
      revocar: vi.fn().mockResolvedValue(undefined),
      crear: vi.fn().mockResolvedValue({ id: '01950000-0000-7000-8000-000000000501' }),
    };
    const auth = new AuthService(
      usuariosModel as unknown as UsuariosModel,
      new SesionesService(sesionesModel as unknown as SesionesModel, {
        get: (clave: string) => (clave === 'MINUTOS_SESION' ? 720 : undefined),
      } as unknown as ConfigService),
      { registrar: vi.fn() } as unknown as IntentosModel,
      { registrar: vi.fn() } as unknown as BitacoraService,
    );

    const cambio = await auth.cambiarSucursal(CTX_DUENO, { sucursalId: NUEVA_ID });
    expect(cambio.usuarioActual.sucursal?.id).toBe(NUEVA_ID);
    expect(cambio.usuarioActual.sucursal?.codigo).toBe('NOR');
    expect(cambio.usuarioActual.sucursalesDisponibles.map((s) => s.codigo)).toEqual(['CEN', 'NOR']);
  });
});
