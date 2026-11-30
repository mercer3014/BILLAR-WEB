import 'reflect-metadata';
import { ROLES_INICIALES, type MesaSalon, type PartidaEnCurso, type ResumenSalon, type TarifaAplicada } from '@taco/shared';
import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { AlertasModel } from '../../src/models/alertas.model.js';
import { AlertasService } from '../../src/services/alertas.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const SUC = '01950000-0000-7000-8000-000000000010';
const AHORA = new Date('2026-11-29T18:30:00.000Z');
const dec = (n: number | string) => new Prisma.Decimal(n);

const TARIFA: TarifaAplicada = {
  modalidad: 'POR_HORA',
  minutosBloque: 1,
  minutosTolerancia: 0,
  minutosMinimo: 0,
  redondeo: 0,
  franjas: [
    { nombre: 'Siempre', diasSemana: [1, 2, 3, 4, 5, 6, 7], horaInicio: '00:00', horaFin: '00:00', precioHora: 60 },
  ],
  cruceFranja: 'PRORRATEO',
  zonaHoraria: 'America/La_Paz',
};

const dueno: ContextoSolicitud = {
  usuarioId: 'u-dueno',
  organizacionId: 'org',
  sucursalId: SUC,
  sesionId: 'ses',
  dispositivoId: null,
  permisos: { ...ROLES_INICIALES.Dueño },
  esPropietario: true,
  ip: null,
  agenteUsuario: null,
};

const cajero: ContextoSolicitud = {
  ...dueno,
  usuarioId: 'u-caja',
  esPropietario: false,
  permisos: { ...ROLES_INICIALES.Cajero },
};

function hace(minutos: number): Date {
  return new Date(AHORA.getTime() - minutos * 60_000);
}

function partida(minutosAtras: number, extra: Partial<PartidaEnCurso> = {}): PartidaEnCurso {
  return {
    sesionId: 's1',
    cuentaId: 'cuenta-1',
    iniciaEn: hace(minutosAtras).toISOString(),
    modalidad: 'FIJO',
    minutosContratados: 30,
    jugadores: 2,
    pausas: [],
    tarifaAplicada: TARIFA,
    consumo: 0,
    cliente: null,
    ...extra,
  };
}

function mesa(estado: MesaSalon['estado'], enCurso: PartidaEnCurso | null, id = 'mesa-1'): MesaSalon {
  return {
    id,
    codigo: '1',
    nombre: 'Mesa 1',
    descripcion: null,
    tipo: { codigo: 'POOL', nombre: 'Pool', cobraTiempo: true },
    zona: null,
    colorInsignia: '#111111',
    imagen: null,
    orden: 1,
    version: 1,
    precioHoraActual: 60,
    estado,
    partida: enCurso,
    cuentaAbierta: null,
    reserva: null,
  };
}

function resumen(mesas: MesaSalon[] = [], porCobrar = 0): ResumenSalon {
  return {
    sucursal: { id: SUC, nombre: 'Central' },
    ahoraServidor: AHORA.toISOString(),
    turno: null,
    mesas,
    metricas: { porCobrar, mesasEnUso: mesas.length, mesasActivas: 4 },
  };
}

function servicio(parcial: {
  resumen?: ResumenSalon;
  pendientes?: { id: string; monto: number; metodo: string; fecha: string; cuentaNumero: number }[];
  stock?: { id: string }[];
  reservas?: { id: string; mesa: { nombre: string }; nombreContacto: string; iniciaEn: string; estado: string }[];
  cuentas?: Awaited<ReturnType<AlertasModel['cuentasSinMesa']>>;
  turnos?: Awaited<ReturnType<AlertasModel['turnosAbiertos']>>;
  pagos?: Awaited<ReturnType<AlertasModel['pagosEntre']>>;
  items?: Awaited<ReturnType<AlertasModel['itemsDeCuentas']>>;
  cierre?: Awaited<ReturnType<AlertasModel['ultimoCierre']>>;
  ids?: string[];
}) {
  const salon = { obtenerResumen: vi.fn().mockResolvedValue(parcial.resumen ?? resumen()) };
  const pagosSrv = {
    pendientes: vi.fn().mockResolvedValue(
      (parcial.pendientes ?? []).map((p) => ({
        id: p.id,
        cuentaId: 'c',
        cuentaNumero: p.cuentaNumero,
        mesa: null,
        metodo: p.metodo,
        monto: p.monto,
        referencia: null,
        fecha: p.fecha,
        turnoNumero: 1,
        registradoPor: 'Ana',
      })),
    ),
  };
  const productos = { listarAlertas: vi.fn().mockResolvedValue(parcial.stock ?? []) };
  const reservas = {
    listar: vi.fn().mockResolvedValue({
      fecha: '2026-11-29',
      zonaHoraria: 'America/La_Paz',
      mesas: [],
      reservas: parcial.reservas ?? [],
    }),
  };
  const datos = {
    idsSucursalesOrganizacion: vi.fn().mockResolvedValue(parcial.ids ?? [SUC]),
    exigirSucursalOrganizacion: vi.fn().mockResolvedValue({ id: SUC }),
    metaSucursales: vi.fn().mockImplementation(async (ids: string[]) =>
      ids.map((id) => ({ id, nombre: id === SUC ? 'Central' : 'Norte', zonaHoraria: 'America/La_Paz' })),
    ),
    cuentasSinMesa: vi.fn().mockResolvedValue(parcial.cuentas ?? []),
    turnosAbiertos: vi.fn().mockResolvedValue(parcial.turnos ?? []),
    ultimoCierre: vi.fn().mockResolvedValue(parcial.cierre ?? null),
    pagosEntre: vi.fn().mockResolvedValue(parcial.pagos ?? []),
    itemsDeCuentas: vi.fn().mockResolvedValue(parcial.items ?? []),
  };
  return {
    datos,
    servicio: new AlertasService(
      salon as never,
      pagosSrv as never,
      productos as never,
      reservas as never,
      datos as never,
    ),
  };
}

describe('AlertasService', () => {
  it('marca el tiempo vencido y lo quita cuando la partida ya no se pasa', async () => {
    const conExceso = servicio({
      resumen: resumen([mesa('EXCEDIDA', partida(70))]),
    });
    const aparece = await conExceso.servicio.listar(dueno, {}, AHORA);
    expect(aparece.alertas.map((a) => a.tipo)).toContain('tiempo_vencido');
    expect(aparece.alertas.find((a) => a.tipo === 'tiempo_vencido')?.gravedad).toBe('urgente');

    const alDia = servicio({ resumen: resumen([mesa('OCUPADA', partida(35))]) });
    const resuelto = await alDia.servicio.listar(dueno, {}, AHORA);
    expect(resuelto.alertas.find((a) => a.tipo === 'tiempo_vencido')).toBeUndefined();
  });

  it('marca la mesa quieta y la quita si agregan consumo', async () => {
    const quieta = servicio({
      resumen: resumen([mesa('OCUPADA', partida(200, { modalidad: 'LIBRE', minutosContratados: null }))]),
    });
    expect((await quieta.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).toContain('mesa_sin_movimiento');

    const conConsumo = servicio({
      resumen: resumen([
        mesa('OCUPADA', partida(200, { modalidad: 'LIBRE', minutosContratados: null, consumo: 15 })),
      ]),
    });
    expect((await conConsumo.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).not.toContain(
      'mesa_sin_movimiento',
    );
  });

  it('marca la cuenta sin mesa y la quita al cobrarla', async () => {
    const abierta = servicio({
      cuentas: [
        {
          id: 'cuenta-abierta',
          numero: 12,
          abiertaEn: hace(90),
          saldo: dec('35.50'),
          sucursalId: SUC,
          sucursalNombre: 'Central',
          esDivision: true,
        },
      ],
    });
    const alertas = await abierta.servicio.listar(dueno, {}, AHORA);
    expect(alertas.alertas.find((a) => a.tipo === 'cuenta_sin_mesa')).toMatchObject({
      monto: 35.5,
      detalle: expect.stringContaining('División'),
    });

    const cobrada = servicio({ cuentas: [] });
    expect((await cobrada.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).not.toContain('cuenta_sin_mesa');
  });

  it('marca la reserva que no llegó y la quita si se cumple', async () => {
    const tarde = {
      id: 'reserva-1',
      mesa: { nombre: 'Mesa 4' },
      nombreContacto: 'Ana',
      iniciaEn: hace(40).toISOString(),
      estado: 'CONFIRMADA',
    };
    const pendiente = servicio({ reservas: [tarde] });
    expect((await pendiente.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).toContain('reserva_no_llego');

    const cumplida = servicio({ reservas: [{ ...tarde, estado: 'CUMPLIDA' }] });
    expect((await cumplida.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).not.toContain('reserva_no_llego');
  });

  it('marca el pago por verificar y lo quita si ya no está pendiente', async () => {
    const viejo = servicio({
      pendientes: [{ id: 'pago-1', monto: 40, metodo: 'QR', fecha: hace(45).toISOString(), cuentaNumero: 8 }],
    });
    const alertas = await viejo.servicio.listar(dueno, {}, AHORA);
    expect(alertas.alertas.find((a) => a.tipo === 'pago_por_verificar')).toMatchObject({ gravedad: 'urgente', monto: 40 });

    const confirmado = servicio({ pendientes: [] });
    expect((await confirmado.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).not.toContain(
      'pago_por_verificar',
    );
  });

  it('marca la caja abierta de más y la quita si el turno es del día', async () => {
    const turno = {
      id: 'turno-1',
      sucursalId: SUC,
      sucursalNombre: 'Central',
      cajaId: 'caja-1',
      caja: 'Mostrador',
      cajero: 'Mariela',
      abiertoEn: hace(15 * 60),
      fondoInicial: dec(200),
      pagos: [],
      movimientos: [],
    };
    const larga = servicio({ turnos: [turno] });
    expect((await larga.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).toContain('caja_abierta');

    const reciente = servicio({ turnos: [{ ...turno, abiertoEn: hace(2 * 60) }] });
    expect((await reciente.servicio.listar(dueno, {}, AHORA)).alertas.map((a) => a.tipo)).not.toContain('caja_abierta');
  });

  it('agrupa el stock bajo y lo quita cuando el inventario se repone', async () => {
    const bajo = servicio({
      stock: [
        { id: 'prod-1' },
        { id: 'prod-2' },
      ],
    });
    const alertas = await bajo.servicio.listar(dueno, {}, AHORA);
    expect(alertas.alertas.filter((a) => a.tipo === 'stock_bajo')).toHaveLength(1);
    expect(alertas.alertas[0]?.detalle).toContain('2 productos');

    const repuesto = servicio({ stock: [] });
    expect((await repuesto.servicio.listar(dueno, {}, AHORA)).alertas).toEqual([]);
  });

  it('el cajero no ve el stock y quien solo ajusta inventario no ve la operación', async () => {
    const armado = {
      resumen: resumen([mesa('EXCEDIDA', partida(70))]),
      stock: [{ id: 'prod-1' }],
      turnos: [
        {
          id: 'turno-1',
          sucursalId: SUC,
          sucursalNombre: 'Central',
          cajaId: 'caja-1',
          caja: 'Mostrador',
          cajero: 'Mariela',
          abiertoEn: hace(20 * 60),
          fondoInicial: dec(100),
          pagos: [{ monto: dec(50), estado: 'CONFIRMADO' as const, afectaEfectivo: true }],
          movimientos: [],
        },
      ],
    };
    const deCajero = await servicio(armado).servicio.listar(cajero, {}, AHORA);
    expect(deCajero.alertas.map((a) => a.tipo).sort()).toEqual(['caja_abierta', 'tiempo_vencido']);

    const soloStock: ContextoSolicitud = {
      ...cajero,
      permisos: { 'inventario.ajustar': 'true' },
    };
    const deInventario = await servicio(armado).servicio.listar(soloStock, {}, AHORA);
    expect(deInventario.alertas.map((a) => a.tipo)).toEqual(['stock_bajo']);
  });

  it('un cajero no puede pedir todas las sucursales', async () => {
    const { servicio: api, datos } = servicio({});
    await expect(api.listar(cajero, { todas: '1' }, AHORA)).rejects.toMatchObject({ codigo: 'SIN_PERMISO' });
    expect(datos.idsSucursalesOrganizacion).not.toHaveBeenCalled();
  });

  it('compara hoy con ayer a la misma hora de La Paz y oculta el esperado sin permiso', async () => {
    const { servicio: api } = servicio({
      resumen: resumen([], 80),
      pagos: [
        { cuentaId: 'a', sucursalId: SUC, fecha: new Date('2026-11-29T16:00:00.000Z'), monto: dec(80), estado: 'CONFIRMADO' },
        { cuentaId: 'a', sucursalId: SUC, fecha: new Date('2026-11-29T17:00:00.000Z'), monto: dec(20), estado: 'CONFIRMADO' },
        { cuentaId: 'b', sucursalId: SUC, fecha: new Date('2026-11-29T18:00:00.000Z'), monto: dec(40), estado: 'CONFIRMADO' },
        { cuentaId: 'c', sucursalId: SUC, fecha: new Date('2026-11-29T20:00:00.000Z'), monto: dec(999), estado: 'CONFIRMADO' },
        { cuentaId: 'd', sucursalId: SUC, fecha: new Date('2026-11-28T16:00:00.000Z'), monto: dec(60), estado: 'CONFIRMADO' },
        { cuentaId: 'e', sucursalId: SUC, fecha: new Date('2026-11-28T20:00:00.000Z'), monto: dec(500), estado: 'CONFIRMADO' },
        { cuentaId: 'f', sucursalId: SUC, fecha: new Date('2026-11-29T17:30:00.000Z'), monto: dec(30), estado: 'PENDIENTE' },
      ],
      items: [
        { cuentaId: 'a', sucursalId: SUC, tipo: 'TIEMPO', subtotal: dec(50) },
        { cuentaId: 'a', sucursalId: SUC, tipo: 'PRODUCTO', subtotal: dec(50) },
        { cuentaId: 'b', sucursalId: SUC, tipo: 'TIEMPO', subtotal: dec(10) },
        { cuentaId: 'b', sucursalId: SUC, tipo: 'PRODUCTO', subtotal: dec(30) },
        { cuentaId: 'c', sucursalId: SUC, tipo: 'PRODUCTO', subtotal: dec(999) },
      ],
      turnos: [
        {
          id: 'turno-1',
          sucursalId: SUC,
          sucursalNombre: 'Central',
          cajaId: 'caja-1',
          caja: 'Mostrador',
          cajero: 'Mariela',
          abiertoEn: hace(60),
          fondoInicial: dec(100),
          pagos: [{ monto: dec(40), estado: 'CONFIRMADO', afectaEfectivo: true }],
          movimientos: [],
        },
      ],
      cierre: {
        id: 'turno-0',
        sucursalId: SUC,
        sucursalNombre: 'Central',
        caja: 'Mostrador',
        cajero: 'Mariela',
        cerradoEn: hace(20 * 60),
        diferencia: dec('-12.50'),
      },
    });

    const panel = await api.panel(dueno, {}, AHORA);
    expect(panel.hoy).toMatchObject({
      ventasHoy: 140,
      ventasAyerMismaHora: 60,
      variacionPct: 133.3,
      direccion: 'sube',
      ticketPromedio: 70,
      tiempo: 60,
      consumo: 80,
    });
    expect(panel.ahora).toMatchObject({ porCobrar: 80, mesasTotal: 4, ocupacionPct: 0 });
    expect(panel.cajas.abiertas[0]?.efectivoEsperado).toBe(140);
    expect(panel.cajas.ultimoCierre?.diferencia).toBe(-12.5);
    expect(panel.porSucursal).toBeNull();

    const ciego = await api.panel(cajero, {}, AHORA);
    expect(ciego.cajas.abiertas[0]?.efectivoEsperado).toBeNull();
  });
});
