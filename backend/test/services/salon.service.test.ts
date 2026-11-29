import { describe, expect, it, vi } from 'vitest';
import type { TarifaAplicada } from '@taco/shared';
import type {
  CuentaAbiertaSalonFila,
  MesaSalonFila,
  ReservaSalonFila,
  SalonModel,
  SucursalSalonFila,
} from '../../src/models/salon.model.js';
import { SalonService } from '../../src/services/salon.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const USUARIO_ID = '01950000-0000-7000-8000-000000000100';
const SESION_ID = '01950000-0000-7000-8000-000000000500';

// 2026-11-28T23:00:00.000Z = Sábado 19:00 en America/La_Paz (UTC-4) → franja Noche
const AHORA_NOCHE = new Date('2026-11-28T23:00:00.000Z');
// 2026-11-28T18:00:00.000Z = Sábado 14:00 en America/La_Paz (UTC-4) → franja Día
const AHORA_DIA = new Date('2026-11-28T18:00:00.000Z');

const CTX: ContextoSolicitud = {
  usuarioId: USUARIO_ID,
  organizacionId: ORG_ID,
  sucursalId: SUC_ID,
  sesionId: SESION_ID,
  dispositivoId: null,
  permisos: {},
  ip: '127.0.0.1',
  agenteUsuario: 'Vitest',
};

const TARIFA_POOL_APLICADA: TarifaAplicada = {
  modalidad: 'POR_HORA',
  minutosBloque: 15,
  minutosTolerancia: 5,
  minutosMinimo: 30,
  redondeo: 0.5,
  precioPaquete: null,
  minutosPaquete: null,
  cruceFranja: 'PRORRATEO',
  zonaHoraria: 'America/La_Paz',
  franjas: [
    { nombre: 'Día', diasSemana: [1, 2, 3, 4, 5, 6, 7], horaInicio: '09:00', horaFin: '18:00', precioHora: 15 },
    { nombre: 'Noche', diasSemana: [1, 2, 3, 4, 5, 6, 7], horaInicio: '18:00', horaFin: '09:00', precioHora: 20 },
  ],
};

function hora(hhmm: string): Date {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

function dec(valor: number) {
  return { toString: () => valor.toFixed(2) } as unknown as MesaSalonFila['tarifa'] extends { franjas: Array<{ precio_hora: infer D }> } ? D : never;
}

function crearSucursal(): SucursalSalonFila {
  return {
    id: SUC_ID,
    nombre: 'Sucursal Centro',
    zona_horaria: 'America/La_Paz',
    hora_corte_jornada: hora('06:00'),
  };
}

function crearMesa(id: string, codigo: string, cambios: Partial<MesaSalonFila> = {}): MesaSalonFila {
  return {
    id,
    codigo,
    nombre: `Mesa ${codigo}`,
    descripcion: 'Pool 9 pies',
    color_insignia: '#F2B705',
    orden: Number.parseInt(codigo, 10) || 1,
    version: 1,
    estado_fisico: 'ACTIVA',
    tipo_mesa: { codigo: 'POOL', nombre: 'Pool', cobra_tiempo: true },
    zona: { id: '01950000-0000-7000-8000-000000000700', nombre: 'Zona A' },
    imagen: { ruta: `/demo/mesas/pool-${codigo}.webp` },
    tarifa: {
      estado: 'ACTIVO',
      modalidad: 'POR_HORA',
      franjas: [
        { nombre: 'Día', dias_semana: [1, 2, 3, 4, 5, 6, 7], hora_inicio: hora('09:00'), hora_fin: hora('18:00'), precio_hora: dec(15) },
        { nombre: 'Noche', dias_semana: [1, 2, 3, 4, 5, 6, 7], hora_inicio: hora('18:00'), hora_fin: hora('09:00'), precio_hora: dec(20) },
      ],
    },
    ...cambios,
  };
}

describe('SalonService — estados, franja vigente y métricas', () => {
  it('clasifica correctamente los 7 estados posibles del salón y calcula métricas en Bs', async () => {
    const mesas: MesaSalonFila[] = [
      crearMesa('m-libre', '1'),
      crearMesa('m-ocupada', '2'),
      crearMesa('m-excedida', '3'),
      crearMesa('m-pausada', '4'),
      crearMesa('m-reservada', '5'),
      crearMesa('m-reserva-lejana', '6'),
      crearMesa('m-inactiva', '7', { estado_fisico: 'INACTIVA' }),
      crearMesa('m-mant', '8', { estado_fisico: 'MANTENIMIENTO' }),
      crearMesa('m-consumo', 'M1', {
        tipo_mesa: { codigo: 'CONSUMO', nombre: 'Consumo', cobra_tiempo: false },
        tarifa: null,
      }),
    ];

    const cuentasAbiertas: CuentaAbiertaSalonFila[] = [
      // Mesa 2: OCUPADA (60 min en noche a Bs 20/h = Bs 20) + Bs 36 de productos = Bs 56
      {
        id: 'c-2',
        origen: 'MESA',
        mesa_id: null,
        abierta_en: new Date('2026-11-28T22:00:00Z'),
        descuento_total: dec(0),
        total_pagado: dec(0),
        cliente: { nombre: 'Diego Sánchez' },
        reserva: null,
        sesiones_mesa: [
          {
            id: 's-2',
            mesa_id: 'm-ocupada',
            modalidad: 'LIBRE',
            minutos_contratados: null,
            jugadores: 2,
            inicia_en: new Date(AHORA_NOCHE.getTime() - 60 * 60_000),
            tarifa_aplicada: TARIFA_POOL_APLICADA as unknown as CuentaAbiertaSalonFila['sesiones_mesa'][number]['tarifa_aplicada'],
            estado: 'EN_JUEGO',
            pausas: [],
          },
        ],
        items: [{ tipo: 'PRODUCTO', subtotal: dec(36), sesion_mesa_id: null }],
      },
      // Mesa 3: EXCEDIDA (FIJO 60 min, jugó 75 min: 17:45-18:00 Día Bs 15/h = 3.75 + 18:00-19:00 Noche Bs 20/h = 20 → redondeo 0.50 = Bs 24) + Bs 10 = Bs 34
      {
        id: 'c-3',
        origen: 'MESA',
        mesa_id: null,
        abierta_en: new Date('2026-11-28T22:00:00Z'),
        descuento_total: dec(0),
        total_pagado: dec(0),
        cliente: null,
        reserva: null,
        sesiones_mesa: [
          {
            id: 's-3',
            mesa_id: 'm-excedida',
            modalidad: 'FIJO',
            minutos_contratados: 60,
            jugadores: 4,
            inicia_en: new Date(AHORA_NOCHE.getTime() - 75 * 60_000),
            tarifa_aplicada: TARIFA_POOL_APLICADA as unknown as CuentaAbiertaSalonFila['sesiones_mesa'][number]['tarifa_aplicada'],
            estado: 'EN_JUEGO',
            pausas: [],
          },
        ],
        items: [{ tipo: 'PRODUCTO', subtotal: dec(10), sesion_mesa_id: null }],
      },
      // Mesa 4: PAUSADA (inició hace 40 min, pausada hace 10 min → 30 min jugados = Bs 10)
      {
        id: 'c-4',
        origen: 'MESA',
        mesa_id: null,
        abierta_en: new Date('2026-11-28T22:00:00Z'),
        descuento_total: dec(0),
        total_pagado: dec(0),
        cliente: null,
        reserva: null,
        sesiones_mesa: [
          {
            id: 's-4',
            mesa_id: 'm-pausada',
            modalidad: 'PREPAGO',
            minutos_contratados: 20, // incluso si superó contratado, PAUSADA tiene prioridad
            jugadores: 2,
            inicia_en: new Date(AHORA_NOCHE.getTime() - 40 * 60_000),
            tarifa_aplicada: TARIFA_POOL_APLICADA as unknown as CuentaAbiertaSalonFila['sesiones_mesa'][number]['tarifa_aplicada'],
            estado: 'PAUSADA',
            pausas: [{ inicia_en: new Date(AHORA_NOCHE.getTime() - 10 * 60_000), termina_en: null }],
          },
        ],
        items: [],
      },
      // Mesa M1 (solo consumo): cuenta abierta en la mesa → OCUPADA + Bs 28
      {
        id: 'c-m1',
        origen: 'MESA',
        mesa_id: 'm-consumo',
        abierta_en: new Date('2026-11-28T22:00:00Z'),
        descuento_total: dec(0),
        total_pagado: dec(0),
        cliente: null,
        reserva: { mesa_id: 'm-consumo' },
        sesiones_mesa: [],
        items: [{ tipo: 'PRODUCTO', subtotal: dec(28), sesion_mesa_id: null }],
      },
    ];

    const reservas: ReservaSalonFila[] = [
      // Mesa 5: reserva dentro de 35 min → RESERVADA
      {
        id: 'r-5',
        mesa_id: 'm-reservada',
        inicia_en: new Date(AHORA_NOCHE.getTime() + 35 * 60_000),
        termina_en: new Date(AHORA_NOCHE.getTime() + 155 * 60_000),
        nombre_contacto: 'Carla M.',
        personas: 4,
      },
      // Mesa 6: reserva dentro de 75 min → sigue LIBRE pero expone la próxima reserva de hoy
      {
        id: 'r-6',
        mesa_id: 'm-reserva-lejana',
        inicia_en: new Date(AHORA_NOCHE.getTime() + 75 * 60_000),
        termina_en: new Date(AHORA_NOCHE.getTime() + 195 * 60_000),
        nombre_contacto: 'Diego',
        personas: 6,
      },
    ];

    const salonModel = {
      buscarSucursal: vi.fn().mockResolvedValue(crearSucursal()),
      cargarOperacion: vi.fn().mockResolvedValue({
        turno: {
          id: 't-1',
          numero: 1,
          abierto_en: new Date(AHORA_NOCHE.getTime() - 120 * 60_000),
          caja: { nombre: 'Caja principal' },
        },
        mesas,
        cuentasAbiertas,
        reservas,
      }),
    };

    const service = new SalonService(salonModel as unknown as SalonModel);
    const resumen = await service.obtenerResumen(CTX, AHORA_NOCHE);

    expect(salonModel.buscarSucursal).toHaveBeenCalledTimes(1);
    expect(salonModel.cargarOperacion).toHaveBeenCalledTimes(1);
    expect(resumen.sucursal).toEqual({ id: SUC_ID, nombre: 'Sucursal Centro' });
    expect(resumen.ahoraServidor).toBe(AHORA_NOCHE.toISOString());
    expect(resumen.turno?.caja).toBe('Caja principal');

    const porId = new Map(resumen.mesas.map((m) => [m.id, m]));
    expect(porId.get('m-libre')?.estado).toBe('LIBRE');
    expect(porId.get('m-libre')?.precioHoraActual).toBe(20); // 19:00 La Paz = Noche
    expect(porId.get('m-ocupada')?.estado).toBe('OCUPADA');
    expect(porId.get('m-ocupada')?.partida?.consumo).toBe(36);
    expect(porId.get('m-ocupada')?.partida?.cliente).toBe('Diego Sánchez');
    expect(porId.get('m-excedida')?.estado).toBe('EXCEDIDA');
    expect(porId.get('m-pausada')?.estado).toBe('PAUSADA');
    expect(porId.get('m-reservada')?.estado).toBe('RESERVADA');
    expect(porId.get('m-reservada')?.reserva?.contacto).toBe('Carla M.');
    expect(porId.get('m-reserva-lejana')?.estado).toBe('LIBRE');
    expect(porId.get('m-reserva-lejana')?.reserva?.contacto).toBe('Diego');
    expect(porId.get('m-inactiva')?.estado).toBe('INACTIVA');
    expect(porId.get('m-mant')?.estado).toBe('MANTENIMIENTO');
    expect(porId.get('m-consumo')?.estado).toBe('OCUPADA');
    expect(porId.get('m-consumo')?.precioHoraActual).toBeNull();

    // Métricas: 56 + 34 + 10 + 28 = Bs 128; en uso: ocupada, excedida, pausada, consumo = 4; activas: 7
    expect(resumen.metricas).toEqual({
      porCobrar: 128,
      mesasEnUso: 4,
      mesasActivas: 7,
    });
  });

  it('una cuenta reabierta sin mesa (incluso con reserva enlazada) no ocupa su mesa antigua, pero sigue por cobrar', async () => {
    const reabierta: CuentaAbiertaSalonFila = {
      id: 'c-reabierta',
      origen: 'MESA',
      mesa_id: null,
      abierta_en: new Date('2026-11-28T22:00:00Z'),
      descuento_total: dec(5),
      total_pagado: dec(8),
      cliente: null,
      reserva: { mesa_id: 'm-1' },
      sesiones_mesa: [
        {
          id: 's-fin',
          mesa_id: 'm-1',
          modalidad: 'LIBRE',
          minutos_contratados: null,
          jugadores: 2,
          inicia_en: new Date(AHORA_DIA.getTime() - 60 * 60_000),
          tarifa_aplicada: TARIFA_POOL_APLICADA as unknown as CuentaAbiertaSalonFila['sesiones_mesa'][number]['tarifa_aplicada'],
          estado: 'FINALIZADA',
          pausas: [],
        },
      ],
      items: [{ tipo: 'TIEMPO', subtotal: dec(43), sesion_mesa_id: 's-fin' }],
    };
    const salonModel = {
      buscarSucursal: vi.fn().mockResolvedValue(crearSucursal()),
      cargarOperacion: vi.fn().mockResolvedValue({
        turno: null,
        mesas: [crearMesa('m-1', '1')],
        cuentasAbiertas: [reabierta],
        reservas: [],
      }),
    };

    const resumen = await new SalonService(salonModel as unknown as SalonModel).obtenerResumen(CTX, AHORA_DIA);

    expect(resumen.mesas[0]).toMatchObject({ estado: 'LIBRE', cuentaAbierta: null, partida: null });
    expect(resumen.metricas).toMatchObject({ porCobrar: 30, mesasEnUso: 0 });
  });

  it('usa la zona horaria de la sucursal para precioHoraActual en franja de día', async () => {
    const salonModel = {
      buscarSucursal: vi.fn().mockResolvedValue(crearSucursal()),
      cargarOperacion: vi.fn().mockResolvedValue({
        turno: null,
        mesas: [crearMesa('m-1', '1')],
        cuentasAbiertas: [],
        reservas: [],
      }),
    };

    const service = new SalonService(salonModel as unknown as SalonModel);
    const resumen = await service.obtenerResumen(CTX, AHORA_DIA);

    expect(resumen.mesas[0]?.precioHoraActual).toBe(15); // 14:00 La Paz = Día
    expect(resumen.turno).toBeNull();
  });
});
