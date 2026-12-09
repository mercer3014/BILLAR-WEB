import { describe, expect, it, vi } from 'vitest';
import { filtrosBitacoraSchema, guardarTicketSchema } from '@taco/shared';
import type { BitacoraModel, BitacoraEntradaFila } from '../../src/models/bitacora.model.js';
import type { SucursalesModel } from '../../src/models/sucursales.model.js';
import type { TicketModel } from '../../src/models/ticket.model.js';
import { BitacoraConsultaService, aEntrada } from '../../src/services/bitacora-consulta.service.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { TicketService } from '../../src/services/ticket.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const LOGO_ID = '01950000-0000-7000-8000-000000000900';

const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000101',
  organizacionId: ORG_ID,
  sucursalId: SUC_ID,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'configuracion.editar': 'true', 'bitacora.ver': 'true' },
  esPropietario: false,
  ip: null,
  agenteUsuario: null,
};

const FILA_TICKET = {
  ancho_papel: 'MM58' as const,
  nombre_negocio: 'Billar El Junte',
  encabezado: null,
  pie: 'Gracias',
  mostrar_documento: true,
  abrir_gaveta: true,
  imprimir_al_cobrar: true,
  nombre_impresora: null,
  mostrar_cliente: false,
  mostrar_mesa: true,
  mostrar_cajero: false,
  mostrar_tiempo: true,
  mostrar_logo: true,
};

describe('Ticket: opciones de impresión', () => {
  it('devuelve las opciones guardadas y la URL del logo', async () => {
    const modelo = {
      buscar: vi.fn(async () => FILA_TICKET),
      logo: vi.fn(async () => ({ id: LOGO_ID, ruta: 'org/logo.png' })),
      nombreSucursal: vi.fn(),
    };
    const servicio = new TicketService(modelo as unknown as TicketModel, { registrar: vi.fn() } as unknown as BitacoraService);
    const vista = await servicio.obtener(CTX);
    expect(vista).toMatchObject({ mostrarCliente: false, mostrarCajero: false, mostrarLogo: true, anchoPapel: 'MM58' });
    expect(vista.logoUrl).toBe(`/api/v1/archivos/${LOGO_ID}`);
  });

  it('sin configuración guardada muestra todo y no inventa logo', async () => {
    const modelo = {
      buscar: vi.fn(async () => null),
      logo: vi.fn(async () => null),
      nombreSucursal: vi.fn(async () => 'Centro'),
    };
    const servicio = new TicketService(modelo as unknown as TicketModel, { registrar: vi.fn() } as unknown as BitacoraService);
    const vista = await servicio.obtener(CTX);
    expect(vista).toMatchObject({
      nombreNegocio: 'Centro',
      mostrarCliente: true,
      mostrarMesa: true,
      mostrarCajero: true,
      mostrarTiempo: true,
      mostrarLogo: true,
      logoUrl: null,
    });
  });

  it('guarda las opciones nuevas y lo deja en la bitácora con el antes y el después', async () => {
    const guardar = vi.fn(async (_s: string, d: typeof FILA_TICKET) => d);
    const registrar = vi.fn();
    const modelo = {
      buscar: vi.fn(async () => FILA_TICKET),
      guardar,
      logo: vi.fn(async () => null),
      nombreSucursal: vi.fn(),
    };
    const servicio = new TicketService(modelo as unknown as TicketModel, { registrar } as unknown as BitacoraService);
    const datos = guardarTicketSchema.parse({
      anchoPapel: 'MM80',
      nombreNegocio: 'Billar El Junte',
      encabezado: null,
      pie: null,
      mostrarDocumento: false,
      abrirGaveta: true,
      imprimirAlCobrar: true,
      nombreImpresora: null,
      mostrarCliente: true,
      mostrarMesa: false,
      mostrarCajero: true,
      mostrarTiempo: false,
      mostrarLogo: false,
    });
    const r = await servicio.guardar(CTX, datos);
    expect(guardar).toHaveBeenCalledWith(
      SUC_ID,
      expect.objectContaining({ mostrar_mesa: false, mostrar_tiempo: false, mostrar_logo: false, mostrar_cliente: true }),
    );
    expect(r).toMatchObject({ mostrarMesa: false, mostrarTiempo: false, mostrarLogo: false, logoUrl: null });
    expect(registrar).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({
        modulo: 'ticket',
        datos_antes: expect.objectContaining({ mostrarMesa: true }),
        datos_despues: expect.objectContaining({ mostrarMesa: false }),
      }),
    );
  });

  it('el esquema exige las opciones nuevas', () => {
    const r = guardarTicketSchema.safeParse({
      anchoPapel: 'MM80',
      nombreNegocio: 'X',
      encabezado: null,
      pie: null,
      mostrarDocumento: true,
      abrirGaveta: true,
      imprimirAlCobrar: true,
      nombreImpresora: null,
    });
    expect(r.success).toBe(false);
  });
});

describe('Bitácora: consulta con detalle', () => {
  const fila = (extra: Partial<BitacoraEntradaFila> = {}): BitacoraEntradaFila => ({
    id: '01950000-0000-7000-8000-000000000777',
    fecha: new Date('2026-12-06T20:00:00Z'),
    modulo: 'caja',
    accion: 'registrar',
    entidad: 'movimiento_caja',
    entidad_id: '01950000-0000-7000-8000-000000000778',
    descripcion: 'Retiro a caja fuerte',
    datos_antes: null,
    datos_despues: { tipo: 'SANGRIA', monto: 200, motivo: 'Caja fuerte' },
    ip: '127.0.0.1',
    agente_usuario: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140',
    sucursal: { nombre: 'Centro' },
    usuario: { id: 'u1', persona: { nombres: 'Ana', apellidos: 'Rojas' } },
    ...extra,
  });

  it('entrega quién, dónde y con qué equipo, y oculta montos de caja a quien no ve el esperado', () => {
    const oculto = aEntrada(fila(), false);
    expect(oculto).toMatchObject({
      usuario: 'Ana Rojas',
      sucursal: 'Centro',
      entidadId: '01950000-0000-7000-8000-000000000778',
      dispositivo: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140',
      datosDespues: { tipo: 'SANGRIA', monto: null, motivo: 'Caja fuerte' },
    });
    expect(aEntrada(fila(), true).datosDespues).toMatchObject({ monto: 200 });
  });

  it('pasa los filtros de módulo y texto al modelo', async () => {
    const listarPaginado = vi.fn(async () => ({ filas: [fila()], total: 1 }));
    const servicio = new BitacoraConsultaService(
      { listarPaginado } as unknown as BitacoraModel,
      { buscar: vi.fn(async () => ({ zona_horaria: 'America/La_Paz' })) } as unknown as SucursalesModel,
    );
    const filtros = filtrosBitacoraSchema.parse({ modulo: 'caja', buscar: '  fuerte ', pagina: '2', porPagina: '10' });
    const r = await servicio.listar(CTX, filtros);
    expect(listarPaginado).toHaveBeenCalledWith(
      expect.objectContaining({ modulo: 'caja', buscar: 'fuerte', pagina: 2, porPagina: 10, soloSucursalId: SUC_ID }),
    );
    expect(r).toMatchObject({ total: 1, pagina: 2, porPagina: 10 });
  });
});
