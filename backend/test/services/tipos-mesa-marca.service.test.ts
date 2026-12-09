import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import type { SucursalesModel } from '../../src/models/sucursales.model.js';
import type { TipoMesaGestionFila, ZonasModel } from '../../src/models/zonas.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { SucursalesService } from '../../src/services/sucursales.service.js';
import { codigoLibre, ZonasService } from '../../src/services/zonas.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const TIPO_ID = '01950000-0000-7000-8000-000000000040';
const LOGO_ID = '01950000-0000-7000-8000-000000000050';

const CTX_DUENO: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000100',
  organizacionId: ORG_ID,
  sucursalId: '01950000-0000-7000-8000-000000000010',
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'mesas.editar': 'true', 'sucursales.gestionar': 'true' },
  esPropietario: true,
  ip: null,
  agenteUsuario: null,
};
const CTX_ENCARGADO: ContextoSolicitud = { ...CTX_DUENO, esPropietario: false };

const POOL: TipoMesaGestionFila = {
  id: TIPO_ID,
  codigo: 'POOL',
  nombre: 'Pool',
  cobra_tiempo: true,
  estado: 'ACTIVO',
  _count: { mesas: 3 },
};

function zonasCon(modelo: Partial<ZonasModel>) {
  const bitacora = { registrar: vi.fn().mockResolvedValue(undefined) };
  const servicio = new ZonasService(
    modelo as ZonasModel,
    bitacora as unknown as BitacoraService,
    { emitir: vi.fn() } as unknown as EventosGateway,
  );
  return { servicio, bitacora };
}

describe('codigo de tipo de mesa', () => {
  it('sale del nombre, sin tildes, y se numera si ya existe', () => {
    expect(codigoLibre('Mesa VIP', new Set())).toBe('MESA-VIP');
    expect(codigoLibre('Pequeña sala', new Set())).toBe('PEQUENA-SALA');
    expect(codigoLibre('Pool', new Set(['POOL', 'POOL-2']))).toBe('POOL-3');
  });
});

describe('ZonasService — tipos de mesa', () => {
  it('el encargado no puede crear tipos (se comparten entre sucursales)', async () => {
    const crearTipo = vi.fn();
    const { servicio } = zonasCon({ crearTipo, listarTiposGestion: vi.fn().mockResolvedValue([]) });
    await expect(servicio.crearTipoMesa(CTX_ENCARGADO, { nombre: 'Snooker', cobraTiempo: true })).rejects.toMatchObject({
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    expect(crearTipo).not.toHaveBeenCalled();
  });

  it('nombre repetido (sin importar mayúsculas) → 409', async () => {
    const { servicio } = zonasCon({ listarTiposGestion: vi.fn().mockResolvedValue([POOL]), crearTipo: vi.fn() });
    await expect(servicio.crearTipoMesa(CTX_DUENO, { nombre: 'POOL', cobraTiempo: true })).rejects.toMatchObject({
      estadoHttp: HttpStatus.CONFLICT,
    });
  });

  it('crea con código propio y deja bitácora', async () => {
    const crearTipo = vi.fn().mockResolvedValue({ ...POOL, id: TIPO_ID, codigo: 'CONSUMO', nombre: 'Consumo', cobra_tiempo: false, _count: { mesas: 0 } });
    const { servicio, bitacora } = zonasCon({ listarTiposGestion: vi.fn().mockResolvedValue([POOL]), crearTipo });
    const tipo = await servicio.crearTipoMesa(CTX_DUENO, { nombre: 'Consumo', cobraTiempo: false });
    expect(crearTipo).toHaveBeenCalledWith(ORG_ID, 'CONSUMO', 'Consumo', false);
    expect(tipo).toMatchObject({ nombre: 'Consumo', cobraTiempo: false, estado: 'ACTIVO', mesas: 0 });
    expect(bitacora.registrar).toHaveBeenCalledOnce();
  });

  it('no cambia si cobra tiempo mientras haya mesas de ese tipo ocupadas', async () => {
    const actualizarTipo = vi.fn();
    const { servicio } = zonasCon({
      buscarTipo: vi.fn().mockResolvedValue(POOL),
      contarMesasEnUso: vi.fn().mockResolvedValue(1),
      actualizarTipo,
    });
    await expect(servicio.actualizarTipoMesa(CTX_DUENO, TIPO_ID, { cobraTiempo: false })).rejects.toMatchObject({
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(actualizarTipo).not.toHaveBeenCalled();
  });

  it('desactivar no consulta mesas en uso y guarda el estado', async () => {
    const actualizarTipo = vi.fn().mockResolvedValue(undefined);
    const contarMesasEnUso = vi.fn();
    const { servicio } = zonasCon({
      buscarTipo: vi.fn().mockResolvedValueOnce(POOL).mockResolvedValueOnce({ ...POOL, estado: 'INACTIVO' }),
      contarMesasEnUso,
      actualizarTipo,
    });
    const tipo = await servicio.actualizarTipoMesa(CTX_DUENO, TIPO_ID, { estado: 'INACTIVO' });
    expect(contarMesasEnUso).not.toHaveBeenCalled();
    expect(actualizarTipo).toHaveBeenCalledWith(ORG_ID, TIPO_ID, { nombre: undefined, cobra_tiempo: undefined, estado: 'INACTIVO' });
    expect(tipo.estado).toBe('INACTIVO');
  });
});

describe('SucursalesService — logo y nombre del negocio', () => {
  function sucursalesCon(modelo: Partial<SucursalesModel>) {
    const bitacora = { registrar: vi.fn().mockResolvedValue(undefined) };
    const servicio = new SucursalesService(
      modelo as SucursalesModel,
      bitacora as unknown as BitacoraService,
      { emitir: vi.fn() } as unknown as EventosGateway,
    );
    return { servicio, bitacora };
  }

  it('cualquier usuario con sesión lee la marca; sin logo, la URL es nula', async () => {
    const { servicio } = sucursalesCon({ leerMarca: vi.fn().mockResolvedValue({ nombre_comercial: 'Billar El Junte', logo: null }) });
    await expect(servicio.obtenerMarca(CTX_ENCARGADO)).resolves.toEqual({
      nombreComercial: 'Billar El Junte',
      logoId: null,
      logoUrl: null,
    });
  });

  it('solo el propietario la cambia', async () => {
    const guardarMarca = vi.fn();
    const { servicio } = sucursalesCon({ guardarMarca });
    await expect(servicio.guardarMarca(CTX_ENCARGADO, { nombreComercial: 'Otro', logoId: null })).rejects.toMatchObject({
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    expect(guardarMarca).not.toHaveBeenCalled();
  });

  it('rechaza un logo que no es imagen de la organización', async () => {
    const guardarMarca = vi.fn();
    const { servicio } = sucursalesCon({
      leerMarca: vi.fn().mockResolvedValue({ nombre_comercial: 'Billar El Junte', logo: null }),
      existeImagen: vi.fn().mockResolvedValue(false),
      guardarMarca,
    });
    await expect(servicio.guardarMarca(CTX_DUENO, { nombreComercial: 'El Junte', logoId: LOGO_ID })).rejects.toMatchObject({
      estadoHttp: HttpStatus.UNPROCESSABLE_ENTITY,
    });
    expect(guardarMarca).not.toHaveBeenCalled();
  });

  it('guarda, devuelve la URL del logo y deja bitácora', async () => {
    const leerMarca = vi
      .fn()
      .mockResolvedValueOnce({ nombre_comercial: 'Billar El Junte', logo: null })
      .mockResolvedValueOnce({ nombre_comercial: 'El Junte', logo: { id: LOGO_ID, ruta: `${ORG_ID}/${LOGO_ID}.webp` } });
    const guardarMarca = vi.fn().mockResolvedValue(undefined);
    const { servicio, bitacora } = sucursalesCon({ leerMarca, existeImagen: vi.fn().mockResolvedValue(true), guardarMarca });
    const marca = await servicio.guardarMarca(CTX_DUENO, { nombreComercial: 'El Junte', logoId: LOGO_ID });
    expect(guardarMarca).toHaveBeenCalledWith(ORG_ID, 'El Junte', LOGO_ID);
    expect(marca).toEqual({ nombreComercial: 'El Junte', logoId: LOGO_ID, logoUrl: `/api/v1/archivos/${LOGO_ID}` });
    expect(bitacora.registrar).toHaveBeenCalledOnce();
  });
});
