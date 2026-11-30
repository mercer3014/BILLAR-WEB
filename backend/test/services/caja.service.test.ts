import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { ROLES_INICIALES } from '@taco/shared';
import { describe, expect, it, vi } from 'vitest';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { CajaModel, OperacionesCaja } from '../../src/models/caja.model.js';
import { ArqueosService } from '../../src/services/arqueos.service.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { CajaService } from '../../src/services/caja.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const SUC_ID = '01950000-0000-7000-8000-000000000010';
const CAJERA_ID = '01950000-0000-7000-8000-000000000100';
const OTRA_ID = '01950000-0000-7000-8000-000000000101';
const ENCARGADO_ID = '01950000-0000-7000-8000-000000000102';
const GAVETA_ID = '01950000-0000-7000-8000-000000000200';
const FUERTE_ID = '01950000-0000-7000-8000-000000000201';
const B100 = '01950000-0000-7000-8000-000000000300';
const B50 = '01950000-0000-7000-8000-000000000301';
const M1 = '01950000-0000-7000-8000-000000000302';
const M010 = '01950000-0000-7000-8000-000000000303';
const HIELO = '01950000-0000-7000-8000-000000000400';
const CAMBIO = '01950000-0000-7000-8000-000000000401';

const ctxBase: ContextoSolicitud = {
  usuarioId: CAJERA_ID,
  organizacionId: '01950000-0000-7000-8000-000000000001',
  sucursalId: SUC_ID,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { ...ROLES_INICIALES.Cajero } as Record<string, string>,
  ip: null,
  agenteUsuario: null,
};
/** Permisos reales de los roles iniciales */
const CAJERA = ctxBase;
const OTRA_CAJERA: ContextoSolicitud = { ...ctxBase, usuarioId: OTRA_ID };
const ENCARGADO: ContextoSolicitud = {
  ...ctxBase,
  usuarioId: ENCARGADO_ID,
  permisos: { ...ROLES_INICIALES.Encargado } as Record<string, string>,
};

// Sábado 14:00 en La Paz
const AHORA = new Date('2026-11-28T18:00:00.000Z');
const luego = (minutos: number) => new Date(AHORA.getTime() + minutos * 60_000);
const dec = (v: number | string) => new Prisma.Decimal(v);

type Fila = Record<string, any>;

const persona = (nombres: string) => ({ persona: { nombres, apellidos: null } });
const NOMBRES: Record<string, string> = { [CAJERA_ID]: 'Mariela', [OTRA_ID]: 'Carla', [ENCARGADO_ID]: 'Jorge' };

const DENOMINACIONES = [
  { id: B100, valor: dec(100), tipo: 'BILLETE', etiqueta: 'Bs 100' },
  { id: B50, valor: dec(50), tipo: 'BILLETE', etiqueta: 'Bs 50' },
  { id: M1, valor: dec(1), tipo: 'MONEDA', etiqueta: 'Bs 1' },
  { id: M010, valor: dec('0.10'), tipo: 'MONEDA', etiqueta: '10 ctvs' },
];

const METODOS = {
  EFECTIVO: { codigo: 'EFECTIVO', nombre: 'Efectivo', afecta_efectivo: true, orden: 0 },
  QR: { codigo: 'QR', nombre: 'QR', afecta_efectivo: false, orden: 1 },
};

function crearBase() {
  return {
    turnos: [] as Fila[],
    jornadas: [] as Fila[],
    conteos: [] as Fila[],
    pagos: [] as Fila[],
    movimientos: [] as Fila[],
    arqueos: [] as Fila[],
    cuentasAbiertas: [] as Fila[],
    claves: [] as Fila[],
    parametros: {} as Record<string, unknown>,
    correlativo: 0,
  };
}
type Base = ReturnType<typeof crearBase>;
const TABLAS = ['turnos', 'jornadas', 'conteos', 'pagos', 'movimientos', 'arqueos', 'cuentasAbiertas', 'claves'] as const;

function operaciones(base: Base): OperacionesCaja {
  let serie = 0;
  const id = (tipo: string) => `${tipo}-${(serie += 1)}-${Math.random()}`;
  const vigente = (t: Fila) => t.estado === 'ABIERTO' || t.estado === 'EN_ARQUEO';
  const filaTurno = (t: Fila | undefined) =>
    t
      ? {
          fondo_siguiente: null,
          cerrado_en: null,
          ...t,
          caja: { nombre: 'Caja principal', fondo_estandar: dec(200) },
          jornada: { fecha_operativa: base.jornadas.find((j) => j.id === t.jornada_id)!.fecha_operativa },
          cajero: persona(NOMBRES[t.cajero_id]!),
          sucursal: { nombre: 'Sucursal Centro', configuracion_ticket: { nombre_negocio: 'BILLAR EL JUNTE' } },
        }
      : null;
  const nuevoMovimiento = (d: Fila) => {
    const fila: Fila = {
      origen: 'CAJA',
      estado: 'REGISTRADO',
      movimiento_par_id: null,
      ...d,
      id: id('mov'),
      motivo: d.motivo_id ? { nombre: 'Motivo' } : null,
      registrado_por: persona(NOMBRES[d.registrado_por_id]!),
      autorizado_por: d.autorizado_por_id ? persona(NOMBRES[d.autorizado_por_id]!) : null,
    };
    base.movimientos.push(fila);
    return fila;
  };

  const op = {
    bloquearSucursal: async () => ({ zona_horaria: 'America/La_Paz', hora_corte_jornada: new Date('1970-01-01T06:00:00Z') }),
    turnoVigente: async () => filaTurno(base.turnos.find(vigente)),
    leerTurno: async (turnoId: string) => filaTurno(base.turnos.find((t) => t.id === turnoId)),
    bloquearTurno: async (turnoId: string) => filaTurno(base.turnos.find((t) => t.id === turnoId)),
    cajasOperativas: async () => [
      { id: GAVETA_ID, codigo: '099', nombre: 'Caja principal', tipo: 'MOSTRADOR', fondo_estandar: dec(200), fondo_anterior: null },
    ],
    cajaFuerte: async () => ({ id: FUERTE_ID, nombre: 'Caja fuerte' }),
    denominaciones: async () => DENOMINACIONES,
    jornadaAbierta: async () => base.jornadas.find((j) => j.estado !== 'CERRADA') ?? null,
    jornadaDeFecha: async (fecha: Date) =>
      base.jornadas.find((j) => j.fecha_operativa.getTime() === fecha.getTime()) ?? null,
    crearJornada: async (fecha: Date) => {
      const jornada = { id: id('jornada'), fecha_operativa: fecha, estado: 'ABIERTA' };
      base.jornadas.push(jornada);
      return jornada;
    },
    cerrarJornada: async (jornadaId: string) => {
      base.jornadas.find((j) => j.id === jornadaId)!.estado = 'CERRADA';
    },
    reabrirJornada: async (jornadaId: string) => {
      base.jornadas.find((j) => j.id === jornadaId)!.estado = 'REABIERTA';
    },
    siguienteNumeroTurno: async () => (base.correlativo += 1),
    crearTurno: async (d: Fila) => {
      const turno = { ...d, id: id('turno'), estado: 'ABIERTO' };
      base.turnos.push(turno);
      return { id: turno.id, numero: d.numero };
    },
    actualizarTurno: async (turnoId: string, d: Fila) => {
      Object.assign(base.turnos.find((t) => t.id === turnoId)!, d);
    },
    crearConteo: async (d: Fila, detalles: Fila[]) => void base.conteos.push({ ...d, detalles }),
    conteoDeArqueo: async (arqueoId: string) =>
      base.conteos
        .find((c) => c.arqueo_id === arqueoId)!
        .detalles.map((l: Fila) => {
          const d = DENOMINACIONES.find((x) => x.id === l.denominacion_id)!;
          return { cantidad: l.cantidad, subtotal: l.subtotal, denominacion: { etiqueta: d.etiqueta, valor: d.valor } };
        }),
    pagosDelTurno: async (turnoId: string) => base.pagos.filter((p) => p.turno_id === turnoId),
    movimientosDelTurno: async (turnoId: string, cajaId: string) =>
      base.movimientos.filter((m) => m.turno_id === turnoId && m.caja_id === cajaId),
    costoMermasDelTurno: async () => dec(0),
    cuentasAbiertasDelTurno: async (turnoId: string) => base.cuentasAbiertas.filter((c) => c.turno_id === turnoId),
    motivos: async () => [
      { id: HIELO, tipo: 'GASTO_MENOR', nombre: 'Hielo', monto_requiere_autorizacion: dec(80) },
      { id: CAMBIO, tipo: 'INGRESO_DUENO', nombre: 'Cambio del dueño', monto_requiere_autorizacion: null },
    ],
    crearMovimiento: async (d: Fila) => nuevoMovimiento(d),
    crearSangria: async (d: Fila, cajaFuerteId: string) => {
      const salida = nuevoMovimiento(d);
      const entrada = nuevoMovimiento({ ...d, caja_id: cajaFuerteId, tipo: 'SANGRIA_ENTRADA', direccion: 'ENTRADA' });
      salida.movimiento_par_id = entrada.id;
      entrada.movimiento_par_id = salida.id;
      return salida;
    },
    parametro: async (clave: string) => base.parametros[clave] ?? null,
    ultimoArqueo: async (turnoId: string) =>
      base.arqueos.filter((a) => a.turno_id === turnoId).sort((a, b) => b.version - a.version)[0] ?? null,
    crearArqueo: async (d: Fila) => {
      const arqueo = { ...d, id: `01950000-0000-7000-8000-${String(base.arqueos.length + 1).padStart(12, '0')}` };
      base.arqueos.push(arqueo);
      return { id: arqueo.id };
    },
    actualizarArqueo: async (arqueoId: string, d: Fila) => {
      Object.assign(base.arqueos.find((a) => a.id === arqueoId)!, d);
    },
    nombreUsuario: async (usuarioId: string) => NOMBRES[usuarioId]!,
    reservarClave: async (d: Fila) => {
      if (base.claves.some((c) => c.clave === d.clave)) throw Object.assign(new Error('duplicado'), { code: 'P2002' });
      base.claves.push({ ...d, respuesta: null });
    },
    guardarRespuestaClave: async (clave: string, respuesta: unknown) => {
      base.claves.find((c) => c.clave === clave)!.respuesta = respuesta;
    },
  };
  return op as unknown as OperacionesCaja;
}

function crearEntorno() {
  const base = crearBase();
  // Las transacciones van una tras otra (como con la fila bloqueada) y se revierten enteras si fallan
  let cola: Promise<unknown> = Promise.resolve();
  const modelo = {
    buscarClave: async (_s: string, clave: string) => base.claves.find((c) => c.clave === clave) ?? null,
    transaccion<T>(_sucursal: string, fn: (op: OperacionesCaja) => Promise<T>): Promise<T> {
      const turno = cola.then(async () => {
        const copia = Object.fromEntries(TABLAS.map((t) => [t, base[t].map((f) => ({ ...f }))]));
        const correlativo = base.correlativo;
        try {
          return await fn(operaciones(base));
        } catch (error) {
          Object.assign(base, copia, { correlativo });
          throw error;
        }
      });
      cola = turno.catch(() => undefined);
      return turno;
    },
  } as unknown as CajaModel;

  const bitacora = { registrar: vi.fn() };
  const tiempoReal = { emitir: vi.fn() };
  const args = [modelo, bitacora as unknown as BitacoraService, tiempoReal as unknown as EventosGateway] as const;
  return { base, bitacora, tiempoReal, caja: new CajaService(...args), arqueos: new ArqueosService(...args) };
}

/** Bs 200 de fondo: un billete de 100 y dos de 50 */
const FONDO = { conteo: [{ denominacionId: B100, cantidad: 1 }, { denominacionId: B50, cantidad: 2 }] };
const contar = (cien: number, cincuenta = 0, uno = 0) => ({
  conteo: [
    { denominacionId: B100, cantidad: cien },
    { denominacionId: B50, cantidad: cincuenta },
    { denominacionId: M1, cantidad: uno },
  ],
});

/** Turno abierto por la cajera con Bs 38 cobrados en efectivo y Bs 30 por QR sin verificar. */
async function turnoConCobros() {
  const entorno = crearEntorno();
  const turno = await entorno.caja.abrirTurno(CAJERA, FONDO, AHORA);
  const pago = (n: number, metodo: keyof typeof METODOS, monto: number, estado: string) => ({
    id: `pago-${n}`,
    turno_id: turno.id,
    cuenta_id: `cuenta-${n}`,
    monto: dec(monto),
    estado,
    referencia: metodo === 'QR' ? 'REF-1' : null,
    fecha: luego(n),
    metodo_pago: METODOS[metodo],
    cuenta: { numero: n, mesa: { nombre: `Pool ${n}` } },
  });
  entorno.base.pagos.push(pago(1, 'EFECTIVO', 38, 'CONFIRMADO'), pago(2, 'QR', 30, 'PENDIENTE'));
  return { ...entorno, turnoId: turno.id };
}

const sangria = (monto: number) => ({ clase: 'SANGRIA' as const, monto, concepto: 'A caja fuerte' });

describe('Abrir caja', () => {
  it('suma el conteo en el servidor, crea la jornada del día y deja rastro', async () => {
    const { caja, base, bitacora, tiempoReal } = crearEntorno();
    const turno = await caja.abrirTurno(CAJERA, FONDO, AHORA);

    expect(turno).toMatchObject({ numero: 1, fondoInicial: 200, fechaOperativa: '2026-11-28' });
    expect(base.conteos[0]).toMatchObject({ tipo: 'APERTURA' });
    expect(base.conteos[0]!.total.toNumber()).toBe(200);
    expect(base.jornadas).toHaveLength(1);
    expect(bitacora.registrar).toHaveBeenCalledWith(CAJERA, expect.objectContaining({ accion: 'abrir_turno' }));
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'caja:cambio', {});
  });

  it('abrir dos turnos da 409, también si llegan a la vez', async () => {
    const { caja, base } = crearEntorno();
    const [a, b] = await Promise.allSettled([
      caja.abrirTurno(CAJERA, FONDO, AHORA),
      caja.abrirTurno(OTRA_CAJERA, FONDO, AHORA),
    ]);
    expect(a.status).toBe('fulfilled');
    expect(b).toMatchObject({ status: 'rejected', reason: { codigo: 'TURNO_ABIERTO', estadoHttp: HttpStatus.CONFLICT } });
    await expect(caja.abrirTurno(CAJERA, FONDO, luego(1))).rejects.toMatchObject({ codigo: 'TURNO_ABIERTO' });
    expect(base.turnos).toHaveLength(1);
    expect(base.conteos).toHaveLength(1);
  });

  it('a la 01:00 sigue la jornada anterior; pasado el corte cierra la vieja y abre otra', async () => {
    const { caja, base } = crearEntorno();
    // 28/11 a la 01:00 de La Paz: jornada del 27
    await caja.abrirTurno(CAJERA, FONDO, new Date('2026-11-28T05:00:00Z'));
    base.turnos[0]!.estado = 'CERRADO';
    await caja.abrirTurno(CAJERA, FONDO, AHORA);

    expect(base.jornadas.map((j) => [j.fecha_operativa.toISOString().slice(0, 10), j.estado])).toEqual([
      ['2026-11-27', 'CERRADA'],
      ['2026-11-28', 'ABIERTA'],
    ]);
  });

  it('rechaza una denominación que no existe', async () => {
    const { caja, base } = crearEntorno();
    await expect(
      caja.abrirTurno(CAJERA, { conteo: [{ denominacionId: HIELO, cantidad: 1 }] }, AHORA),
    ).rejects.toMatchObject({ codigo: 'DENOMINACION_INVALIDA' });
    expect(base.turnos).toHaveLength(0);
  });
});

describe('Turno actual y arqueo ciego', () => {
  it('un cajero sin caja.ver_esperado no recibe montos esperados; el QR pendiente va aparte', async () => {
    const { caja } = await turnoConCobros();
    const { turno } = await caja.turnoActual(CAJERA);

    expect(turno).not.toHaveProperty('esperado');
    expect(turno).toMatchObject({ fondoInicial: 200, cantidadCobros: 2 });
    expect(turno!.pendientes).toEqual([expect.objectContaining({ metodo: 'QR', monto: 30, mesa: 'Pool 2' })]);
    // Nada de lo que viaja contiene el efectivo cobrado ni el esperado
    expect(JSON.stringify(turno)).not.toMatch(/238|"cobros"|"ventas"/);
  });

  it('con el permiso ve el esperado: el QR no entra al efectivo', async () => {
    const { caja } = await turnoConCobros();
    const { turno } = await caja.turnoActual(ENCARGADO);

    expect(turno!.esperado!.efectivo).toMatchObject({ fondoInicial: 200, cobros: 38, esperado: 238 });
    expect(turno!.esperado!.ventas).toEqual([
      expect.objectContaining({ codigo: 'EFECTIVO', confirmado: { cantidad: 1, total: 38 }, pendiente: { cantidad: 0, total: 0 } }),
      expect.objectContaining({ codigo: 'QR', confirmado: { cantidad: 0, total: 0 }, pendiente: { cantidad: 1, total: 30 } }),
    ]);
  });

  it('el arqueo de un cajero no devuelve el esperado, solo la diferencia', async () => {
    const { arqueos, base, turnoId } = await turnoConCobros();
    const r = await arqueos.arquear(CAJERA, turnoId, contar(2, 0, 40), luego(60));

    expect(r).toMatchObject({ contado: 240, diferencia: 2, estado: 'SOBRANTE', tolerancia: 5, dentroTolerancia: true });
    expect(r).not.toHaveProperty('esperado');
    expect(base.arqueos[0]).toMatchObject({ ciego: true, estado: 'CONFIRMADO', version: 1 });
    expect(base.arqueos[0]!.efectivo_esperado.toNumber()).toBe(238);
    expect((await arqueos.arquear(ENCARGADO, turnoId, contar(2, 0, 38), luego(61))).esperado).toBe(238);
    expect(base.arqueos.map((a) => a.version)).toEqual([1, 2]);
  });

  it('la tolerancia sale de parametro_sucursal', async () => {
    const { arqueos, base, turnoId } = await turnoConCobros();
    base.parametros.tolerancia_arqueo = 1;
    expect(await arqueos.arquear(CAJERA, turnoId, contar(2, 0, 40))).toMatchObject({
      tolerancia: 1,
      dentroTolerancia: false,
      puedeCerrar: false,
    });
  });

  it('otro cajero sin permiso de aprobación no cuenta ni cierra un turno ajeno', async () => {
    const { arqueos, turnoId } = await turnoConCobros();
    await expect(arqueos.arquear(OTRA_CAJERA, turnoId, contar(2))).rejects.toMatchObject({
      codigo: 'TURNO_AJENO',
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    await expect(arqueos.cerrar(OTRA_CAJERA, turnoId, { fondoSiguiente: 0 })).rejects.toMatchObject({ codigo: 'TURNO_AJENO' });
  });
});

describe('Movimientos de caja', () => {
  it('una sangría mayor al esperado da 409, no revela el monto y queda en la bitácora', async () => {
    const { caja, base, bitacora } = await turnoConCobros();

    const error = await caja.registrarMovimiento(CAJERA, sangria(238.1)).catch((e: unknown) => e);

    expect(error).toMatchObject({ codigo: 'EFECTIVO_INSUFICIENTE', estadoHttp: HttpStatus.CONFLICT });
    expect((error as Error).message).not.toContain('238');
    expect(base.movimientos).toHaveLength(0);
    expect(bitacora.registrar).toHaveBeenCalledWith(CAJERA, expect.objectContaining({ accion: 'salida_rechazada' }));
  });

  it('el QR pendiente no sirve para sacar efectivo y el encargado sí ve cuánto hay', async () => {
    const { caja } = await turnoConCobros();
    // 200 + 38 en efectivo; los 30 del QR no están en la gaveta
    await expect(caja.registrarMovimiento(ENCARGADO, sangria(260))).rejects.toThrow('Bs 238,00');
  });

  it('la sangría deja dos filas enlazadas y baja el esperado', async () => {
    const { caja, base } = await turnoConCobros();
    const r = await caja.registrarMovimiento(CAJERA, sangria(150), null, luego(10));

    expect(r).toMatchObject({ clase: 'SANGRIA', direccion: 'SALIDA', monto: 150 });
    expect(base.movimientos.map((m) => [m.tipo, m.direccion, m.caja_id])).toEqual([
      ['SANGRIA_SALIDA', 'SALIDA', GAVETA_ID],
      ['SANGRIA_ENTRADA', 'ENTRADA', FUERTE_ID],
    ]);
    expect(base.movimientos[0]!.movimiento_par_id).toBe(base.movimientos[1]!.id);
    const { turno } = await caja.turnoActual(ENCARGADO);
    expect(turno!.esperado!.efectivo).toMatchObject({ sangrias: 150, esperado: 88 });
    // La entrada a la caja fuerte no aparece como movimiento de la gaveta
    expect(turno!.movimientos).toHaveLength(1);
  });

  it('ingreso y egreso cambian el esperado', async () => {
    const { caja } = await turnoConCobros();
    await caja.registrarMovimiento(CAJERA, { clase: 'INGRESO', motivoId: CAMBIO, monto: 50, concepto: 'Sencillo' });
    await caja.registrarMovimiento(CAJERA, { clase: 'EGRESO', motivoId: HIELO, monto: 20.5, concepto: 'Hielo' });
    const { turno } = await caja.turnoActual(ENCARGADO);
    expect(turno!.esperado!.efectivo).toMatchObject({ ingresos: 50, egresos: 20.5, esperado: 267.5 });
  });

  it('respeta el límite del permiso y el tope del motivo', async () => {
    const { caja, base } = await turnoConCobros();
    const ingreso = { clase: 'INGRESO' as const, motivoId: CAMBIO, monto: 100.1, concepto: 'Sencillo' };
    await expect(caja.registrarMovimiento(CAJERA, ingreso)).rejects.toMatchObject({
      codigo: 'LIMITE_SUPERADO',
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    const hielo = { clase: 'EGRESO' as const, motivoId: HIELO, monto: 90, concepto: 'Hielo' };
    await expect(caja.registrarMovimiento(CAJERA, hielo)).rejects.toMatchObject({ codigo: 'REQUIERE_AUTORIZACION' });
    expect(base.movimientos).toHaveLength(0);

    await expect(caja.registrarMovimiento(ENCARGADO, hielo)).resolves.toMatchObject({ autorizadoPor: 'Jorge' });
  });

  it('el motivo tiene que ser de la clase del movimiento', async () => {
    const { caja } = await turnoConCobros();
    await expect(
      caja.registrarMovimiento(CAJERA, { clase: 'INGRESO', motivoId: HIELO, monto: 10, concepto: 'Mal' }),
    ).rejects.toMatchObject({ codigo: 'MOTIVO_INVALIDO' });
  });

  it('repetir la misma clave no duplica la sangría', async () => {
    const { caja, base } = await turnoConCobros();
    const primero = await caja.registrarMovimiento(CAJERA, sangria(50), 'clave-sangria-1', luego(1));
    const segundo = await caja.registrarMovimiento(CAJERA, sangria(50), 'clave-sangria-1', luego(2));

    expect(segundo).toEqual(primero);
    expect(base.movimientos).toHaveLength(2);
    await expect(caja.registrarMovimiento(CAJERA, sangria(60), 'clave-sangria-1')).rejects.toMatchObject({
      codigo: 'CLAVE_REUTILIZADA',
    });
  });

  it('sin turno abierto da 409', async () => {
    const { caja } = crearEntorno();
    await expect(caja.registrarMovimiento(CAJERA, sangria(1))).rejects.toMatchObject({
      codigo: 'SIN_TURNO',
      estadoHttp: HttpStatus.CONFLICT,
    });
  });
});

describe('Reporte X y cierre', () => {
  it('el reporte X separa lo confirmado de lo pendiente y no cierra nada', async () => {
    const { arqueos, base, turnoId } = await turnoConCobros();
    const x = await arqueos.reporteX(ENCARGADO, luego(30));

    expect(x).toMatchObject({
      tipo: 'X',
      negocio: 'BILLAR EL JUNTE',
      totalConfirmado: 38,
      totalPendiente: 30,
      cantidadCobros: 2,
      efectivo: { esperado: 238 },
      cierre: null,
    });
    expect(base.turnos.find((t) => t.id === turnoId)!.estado).toBe('ABIERTO');
    expect(base.arqueos).toHaveLength(0);
  });

  it('con cuentas abiertas del turno da 409 con la lista', async () => {
    const { arqueos, base, turnoId } = await turnoConCobros();
    base.cuentasAbiertas.push({ id: 'c3', turno_id: turnoId, numero: 3, mesa: { nombre: 'Pool 3' } });
    await arqueos.arquear(CAJERA, turnoId, contar(2, 0, 38));

    await expect(arqueos.cerrar(CAJERA, turnoId, { fondoSiguiente: 0 })).rejects.toMatchObject({
      codigo: 'CUENTAS_ABIERTAS',
      estadoHttp: HttpStatus.CONFLICT,
      detalles: { cuentas: ['N.º 3 · Pool 3'] },
    });
    expect(base.turnos[0]!.estado).toBe('ABIERTO');
  });

  it('sin arqueo, o con la caja movida después de contar, no cierra', async () => {
    const { caja, arqueos, turnoId } = await turnoConCobros();
    await expect(arqueos.cerrar(CAJERA, turnoId, { fondoSiguiente: 0 })).rejects.toMatchObject({ codigo: 'SIN_ARQUEO' });

    const arqueo = await arqueos.arquear(CAJERA, turnoId, contar(2, 0, 38));
    await caja.registrarMovimiento(CAJERA, sangria(100));
    await expect(
      arqueos.cerrar(CAJERA, turnoId, { arqueoId: arqueo.arqueoId, fondoSiguiente: 0 }),
    ).rejects.toMatchObject({ codigo: 'ARQUEO_DESACTUALIZADO', estadoHttp: HttpStatus.CONFLICT });
  });

  it('fuera de tolerancia sin permiso da 403; con permiso cierra y queda aprobado', async () => {
    const { arqueos, base, turnoId } = await turnoConCobros();
    const arqueo = await arqueos.arquear(CAJERA, turnoId, contar(2)); // faltan Bs 38
    expect(arqueo).toMatchObject({ estado: 'FALTANTE', diferencia: -38, puedeCerrar: false });

    await expect(arqueos.cerrar(CAJERA, turnoId, { fondoSiguiente: 100 })).rejects.toMatchObject({
      codigo: 'DIFERENCIA_SIN_APROBACION',
      estadoHttp: HttpStatus.FORBIDDEN,
    });
    expect(base.turnos[0]!.estado).toBe('ABIERTO');

    const r = await arqueos.cerrar(ENCARGADO, turnoId, { fondoSiguiente: 100, comentario: 'Se revisará' });
    expect(r.estado).toBe('CERRADO_CON_DIFERENCIA');
    expect(r.reporte.cierre).toMatchObject({
      contado: 200,
      diferencia: -38,
      estado: 'FALTANTE',
      aprobadoPor: 'Jorge',
      fondoSiguiente: 100,
      aRetirar: 100,
      comentario: 'Se revisará',
    });
    expect(base.arqueos[0]).toMatchObject({ estado: 'APROBADO', aprobado_por_id: ENCARGADO_ID, decision: 'ACEPTADA' });
    expect(base.arqueos[0]!.hash_reporte).toMatch(/^[0-9a-f]{64}$/);
  });

  it('cuadrado cierra con reporte Z; repetir la clave devuelve el mismo y otro intento da 409', async () => {
    const { arqueos, base, turnoId } = await turnoConCobros();
    await arqueos.arquear(CAJERA, turnoId, contar(2, 0, 38));
    await expect(arqueos.cerrar(CAJERA, turnoId, { fondoSiguiente: 500 })).rejects.toMatchObject({
      codigo: 'FONDO_INVALIDO',
      estadoHttp: HttpStatus.BAD_REQUEST,
    });

    const z = await arqueos.cerrar(CAJERA, turnoId, { fondoSiguiente: 200 }, 'clave-cierre-1', luego(90));
    expect(z.estado).toBe('CERRADO');
    expect(z.reporte).toMatchObject({
      tipo: 'Z',
      totalConfirmado: 38,
      totalPendiente: 30,
      efectivo: { esperado: 238 },
      cierre: { contado: 238, diferencia: 0, estado: 'CUADRA', aRetirar: 38, aprobadoPor: null },
    });
    expect(z.reporte.cierre!.conteo).toEqual([
      { etiqueta: 'Bs 100', valor: 100, cantidad: 2, subtotal: 200 },
      { etiqueta: 'Bs 1', valor: 1, cantidad: 38, subtotal: 38 },
    ]);
    expect(base.turnos[0]).toMatchObject({ estado: 'CERRADO', cerrado_por_id: CAJERA_ID });

    expect(await arqueos.cerrar(CAJERA, turnoId, { fondoSiguiente: 200 }, 'clave-cierre-1')).toEqual(z);
    await expect(arqueos.cerrar(CAJERA, turnoId, { fondoSiguiente: 200 })).rejects.toMatchObject({
      codigo: 'TURNO_CERRADO',
      estadoHttp: HttpStatus.CONFLICT,
    });
  });
});
