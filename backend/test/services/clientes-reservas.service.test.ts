import 'reflect-metadata';
import { HttpStatus, type ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { FiltroErrores } from '../../src/filters/errores.filter.js';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import { Prisma } from '../../src/generated/prisma/client.js';
import type {
  ClienteFila,
  ClientesModel,
  EstadoCuentaFilas,
  OperacionesCliente,
} from '../../src/models/clientes.model.js';
import type {
  OperacionesReserva,
  ReservaFila,
  ReservasModel,
} from '../../src/models/reservas.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { ClientesService } from '../../src/services/clientes.service.js';
import { ReservasService, esErrorSolapeReserva } from '../../src/services/reservas.service.js';
import {
  BARRA_ID,
  CLIENTE_ID,
  CTX,
  EFECTIVO_ID,
  INICIO,
  MESA_ID,
  METODOS,
  OTRA_MESA_ID,
  QR_ID,
  SUC_ID,
  crearEntorno,
  dec,
  luego,
  type Fila,
} from '../apoyo/base-cuentas.js';

const RESERVA_ID_1 = '01950000-0000-7000-8000-000000000701';
const RESERVA_ID_2 = '01950000-0000-7000-8000-000000000702';

// ---------------------------------------------------------------------------
// Entorno en memoria para ClientesService
// ---------------------------------------------------------------------------

function crearEntornoClientes() {
  let seq = 0;
  const nuevoId = (p: string) => `${p}-${++seq}`;
  const base = {
    turno: { id: 'turno-1', jornada_id: 'jornada-1' } as { id: string; jornada_id: string } | null,
    clientes: [
      {
        id: CLIENTE_ID,
        tipo: 'PERSONA',
        nombre: 'Rolando M.',
        telefono: '76508821',
        correo: 'rolando@ejemplo.bo',
        tipo_documento: 'CI',
        numero_documento: '7012345',
        complemento: '1A',
        razon_social: 'Rolando M.',
        limite_credito: dec(300),
        notas: 'Frecuente',
        estado: 'ACTIVO',
        eliminado_en: null as Date | null,
        creado_en: INICIO,
      },
    ] as Fila[],
    cuentas: [] as Fila[],
    pagos: [] as Fila[],
    claves: [] as Fila[],
  };

  const aFila = (c: Fila): ClienteFila =>
    ({
      id: c.id,
      tipo: c.tipo,
      nombre: c.nombre,
      telefono: c.telefono,
      correo: c.correo,
      tipo_documento: c.tipo_documento,
      numero_documento: c.numero_documento,
      complemento: c.complemento,
      razon_social: c.razon_social,
      limite_credito: c.limite_credito,
      notas: c.notas,
      creado_en: c.creado_en,
      cuentas: base.cuentas
        .filter((x) => x.cliente_id === c.id && x.estado === 'CREDITO' && x.saldo.gt(0))
        .map((x) => ({ saldo: x.saldo })),
    }) as ClienteFila;

  const op: OperacionesCliente = {
    bloquearCliente: async (id) => {
      const c = base.clientes.find((x) => x.id === id && x.estado === 'ACTIVO' && !x.eliminado_en);
      return c ? aFila(c) : null;
    },
    crearCliente: async (datos) => {
      if (datos.numero_documento) {
        const dup = base.clientes.find(
          (x) =>
            !x.eliminado_en &&
            x.tipo_documento === datos.tipo_documento &&
            x.numero_documento === datos.numero_documento &&
            (x.complemento ?? '') === (datos.complemento ?? ''),
        );
        if (dup) throw Object.assign(new Error('duplicado'), { code: 'P2002' });
      }
      const c: Fila = {
        id: nuevoId('cli'),
        tipo: datos.tipo ?? 'PERSONA',
        nombre: datos.nombre,
        telefono: datos.telefono ?? null,
        correo: datos.correo ?? null,
        tipo_documento: datos.tipo_documento ?? null,
        numero_documento: datos.numero_documento ?? null,
        complemento: datos.complemento ?? null,
        razon_social: datos.razon_social ?? null,
        limite_credito: dec(String(datos.limite_credito ?? 0)),
        notas: datos.notas ?? null,
        estado: 'ACTIVO',
        eliminado_en: null,
        creado_en: INICIO,
      };
      base.clientes.push(c);
      return aFila(c);
    },
    actualizarCliente: async (id, datos) => {
      const c = base.clientes.find((x) => x.id === id && x.estado === 'ACTIVO' && !x.eliminado_en);
      if (!c) return null;
      Object.assign(c, datos);
      return aFila(c);
    },
    eliminarCliente: async (id, ahora) => {
      const c = base.clientes.find((x) => x.id === id);
      if (c) {
        c.estado = 'INACTIVO';
        c.eliminado_en = ahora;
      }
    },
    deudaCliente: async (id) =>
      base.cuentas
        .filter((x) => x.cliente_id === id && x.estado === 'CREDITO' && x.saldo.gt(0))
        .reduce<Prisma.Decimal>((s, x) => s.plus(x.saldo as Prisma.Decimal), dec(0)),
    bloquearCuentasFiadas: async (clienteId, cuentaId) =>
      base.cuentas
        .filter(
          (x) =>
            x.cliente_id === clienteId &&
            x.estado === 'CREDITO' &&
            x.saldo.gt(0) &&
            (!cuentaId || x.id === cuentaId),
        )
        .sort((a, b) => a.numero - b.numero)
        .map((x) => ({
          id: x.id,
          numero: x.numero,
          total: x.total,
          total_pagado: x.total_pagado,
          saldo: x.saldo,
        })),
    hayJornadaAbierta: async () => true,
    turnoAbierto: async () => base.turno,
    metodoPago: async (_org, id) => METODOS.find((m) => m.id === id) ?? null,
    crearPago: async (datos) => {
      const p: Fila = {
        id: nuevoId('pago'),
        ...datos,
        monto: dec(String(datos.monto)),
        es_cobro_de_fiado: Boolean(datos.es_cobro_de_fiado),
        referencia: datos.referencia ?? null,
        fecha: datos.fecha ?? INICIO,
      };
      base.pagos.push(p);
      return {
        id: p.id,
        cuenta_id: p.cuenta_id,
        monto: p.monto,
        estado: p.estado,
        es_cobro_de_fiado: p.es_cobro_de_fiado,
        referencia: p.referencia,
        fecha: p.fecha,
      };
    },
    actualizarCuenta: async (cuentaId, datos) => {
      const c = base.cuentas.find((x) => x.id === cuentaId)!;
      Object.assign(c, datos);
    },
    reservarClave: async (datos) => {
      if (base.claves.some((c) => c.clave === datos.clave)) {
        throw Object.assign(new Error('dup'), { code: 'P2002' });
      }
      base.claves.push({ ...datos, respuesta: null });
    },
    guardarRespuestaClave: async (clave, respuesta) => {
      base.claves.find((c) => c.clave === clave)!.respuesta = respuesta;
    },
  };

  const modelo = {
    buscar: async (_s: string, texto?: string) =>
      base.clientes
        .filter((c) => c.estado === 'ACTIVO' && !c.eliminado_en)
        .filter((c) => {
          if (!texto) return true;
          const q = texto.toLowerCase();
          return (
            c.nombre.toLowerCase().includes(q) ||
            (c.telefono ?? '').includes(q) ||
            (c.numero_documento ?? '').includes(q)
          );
        })
        .map(aFila),
    obtenerEstadoCuenta: async (_s: string, id: string): Promise<EstadoCuentaFilas | null> => {
      const c = base.clientes.find((x) => x.id === id && x.estado === 'ACTIVO' && !x.eliminado_en);
      if (!c) return null;
      return {
        cliente: aFila(c),
        cuentasPendientes: base.cuentas
          .filter((x) => x.cliente_id === id && x.estado === 'CREDITO' && x.saldo.gt(0))
          .map((x) => ({
            id: x.id,
            numero: x.numero,
            estado: x.estado,
            abierta_en: x.abierta_en,
            cerrada_en: x.cerrada_en,
            total: x.total,
            total_pagado: x.total_pagado,
            saldo: x.saldo,
            mesa: { nombre: x.mesaNombre ?? 'Pool 3' },
            sesiones_mesa: [],
            pagos: base.pagos
              .filter((p) => p.cuenta_id === x.id)
              .map((p) => {
                const m = METODOS.find((mm) => mm.id === p.metodo_pago_id)!;
                return {
                  id: p.id,
                  monto: p.monto,
                  estado: p.estado,
                  es_cobro_de_fiado: p.es_cobro_de_fiado,
                  referencia: p.referencia,
                  fecha: p.fecha,
                  metodo_pago: { codigo: m.codigo, nombre: m.nombre },
                };
              }),
          })),
        historial: base.cuentas
          .filter((x) => x.cliente_id === id)
          .map((x) => ({
            id: x.id,
            numero: x.numero,
            estado: x.estado,
            abierta_en: x.abierta_en,
            cerrada_en: x.cerrada_en,
            total: x.total,
            total_pagado: x.total_pagado,
            saldo: x.saldo,
            mesa: { nombre: x.mesaNombre ?? 'Pool 3' },
            sesiones_mesa: [],
            items: [{ descripcion: 'Paceña 620 ml', cantidad: dec(2), subtotal: dec(36) }],
          })),
      } as unknown as EstadoCuentaFilas;
    },
    buscarClave: async (_s: string, clave: string) => base.claves.find((c) => c.clave === clave) ?? null,
    transaccion: async <T>(_s: string, fn: (o: OperacionesCliente) => Promise<T>): Promise<T> => {
      const clientesCopia = base.clientes.map((x) => ({ ...x }));
      const cuentasCopia = base.cuentas.map((x) => ({ ...x }));
      const pagosCopia = base.pagos.map((x) => ({ ...x }));
      const clavesCopia = base.claves.map((x) => ({ ...x }));
      try {
        return await fn(op);
      } catch (err) {
        base.clientes = clientesCopia;
        base.cuentas = cuentasCopia;
        base.pagos = pagosCopia;
        base.claves = clavesCopia;
        throw err;
      }
    },
  } as unknown as ClientesModel;

  const bitacora = { registrar: vi.fn() };
  const tiempoReal = { emitir: vi.fn() };
  const servicio = new ClientesService(
    modelo,
    bitacora as unknown as BitacoraService,
    tiempoReal as unknown as EventosGateway,
  );
  return { base, servicio, bitacora, tiempoReal };
}

// ---------------------------------------------------------------------------
// Entorno en memoria para ReservasService
// ---------------------------------------------------------------------------

function crearEntornoReservas() {
  let seq = 0;
  const nuevoId = (p: string) => `${p}-${++seq}`;
  const base = {
    turno: { id: 'turno-1', jornada_id: 'jornada-1' } as { id: string; jornada_id: string } | null,
    mesas: [
      { id: MESA_ID, codigo: '3', nombre: 'Pool 3', estado_fisico: 'ACTIVA', zona: { nombre: 'Zona A' }, tipo_mesa: { cobra_tiempo: true } },
      { id: OTRA_MESA_ID, codigo: '4', nombre: 'Pool 4', estado_fisico: 'ACTIVA', zona: { nombre: 'Zona B' }, tipo_mesa: { cobra_tiempo: true } },
    ] as Fila[],
    clientes: [{ id: CLIENTE_ID, nombre: 'Rolando M.', telefono: '76508821' }] as Fila[],
    reservas: [] as Fila[],
    cuentas: [] as Fila[],
    items: [] as Fila[],
    pagos: [] as Fila[],
    correlativo: 0,
    simularErrorExclusivoEnCreate: false,
  };

  const aFila = (r: Fila): ReservaFila => {
    const mesa = base.mesas.find((m) => m.id === r.mesa_id)!;
    const cliente = base.clientes.find((c) => c.id === r.cliente_id) ?? null;
    return {
      id: r.id,
      mesa_id: r.mesa_id,
      cliente_id: r.cliente_id ?? null,
      nombre_contacto: r.nombre_contacto,
      telefono_contacto: r.telefono_contacto ?? null,
      inicia_en: r.inicia_en,
      termina_en: r.termina_en,
      personas: r.personas ?? null,
      monto_sena: dec(String(r.monto_sena ?? 0)),
      pago_sena_id: r.pago_sena_id ?? null,
      estado: r.estado,
      notas: r.notas ?? null,
      creado_en: r.creado_en ?? INICIO,
      mesa,
      cliente,
      registrada_por: { persona: { nombres: 'Mariela', apellidos: 'Rojas' } },
    } as unknown as ReservaFila;
  };

  const op: OperacionesReserva = {
    bloquearMesa: async (mesaId) => {
      const m = base.mesas.find((x) => x.id === mesaId);
      return m ? { id: m.id, nombre: m.nombre, estado_fisico: m.estado_fisico } : null;
    },
    buscarCliente: async (clienteId) => {
      const c = base.clientes.find((x) => x.id === clienteId);
      return c ? { id: c.id, nombre: c.nombre } : null;
    },
    bloquearReserva: async (reservaId) => {
      const r = base.reservas.find((x) => x.id === reservaId);
      return r ? aFila(r) : null;
    },
    existeSolape: async (mesaId, iniciaEn, terminaEn, excluirId) => {
      if (base.simularErrorExclusivoEnCreate) return false;
      return base.reservas.some(
        (r) =>
          r.id !== excluirId &&
          r.mesa_id === mesaId &&
          (r.estado === 'PENDIENTE' || r.estado === 'CONFIRMADA') &&
          r.inicia_en < terminaEn &&
          r.termina_en > iniciaEn,
      );
    },
    hayJornadaAbierta: async () => true,
    turnoAbierto: async () => base.turno,
    metodoPago: async (_org, id) => METODOS.find((m) => m.id === id) ?? null,
    siguienteNumeroCuenta: async () => ++base.correlativo,
    crearCuenta: async (datos) => {
      const c = { id: nuevoId('cuenta'), ...datos };
      base.cuentas.push(c);
      return { id: c.id, numero: datos.numero };
    },
    actualizarCuenta: async (cuentaId, datos) => {
      Object.assign(base.cuentas.find((x) => x.id === cuentaId)!, datos);
    },
    crearItem: async (datos) => {
      base.items.push({ id: nuevoId('item'), ...datos });
    },
    crearPago: async (datos) => {
      const p = { id: nuevoId('pago'), ...datos };
      base.pagos.push(p);
      return { id: p.id };
    },
    crearReserva: async (datos) => {
      if (base.simularErrorExclusivoEnCreate) {
        throw Object.assign(
          new Error('conflicting key value violates exclusion constraint "reserva_sin_solape"'),
          { code: '23P01' },
        );
      }
      const r: Fila = {
        id: nuevoId('res'),
        ...datos,
        creado_en: INICIO,
      };
      base.reservas.push(r);
      return aFila(r);
    },
    actualizarReserva: async (reservaId, datos) => {
      const r = base.reservas.find((x) => x.id === reservaId);
      if (!r) return null;
      Object.assign(r, datos);
      return aFila(r);
    },
    cambiarEstadoReserva: async (reservaId, desde, hacia) => {
      const r = base.reservas.find((x) => x.id === reservaId && desde.includes(x.estado));
      if (!r) return null;
      r.estado = hacia;
      return aFila(r);
    },
  };

  const modelo = {
    obtenerSucursal: async () => ({ zona_horaria: 'America/La_Paz' }),
    listarDelDia: async (_s: string, desde: Date, hasta: Date) => ({
      mesas: base.mesas,
      reservas: base.reservas
        .filter((r) => r.inicia_en < hasta && r.termina_en > desde)
        .map(aFila),
    }),
    transaccion: async <T>(_s: string, fn: (o: OperacionesReserva) => Promise<T>): Promise<T> => {
      const resCopia = base.reservas.map((x) => ({ ...x }));
      const cuentasCopia = base.cuentas.map((x) => ({ ...x }));
      const pagosCopia = base.pagos.map((x) => ({ ...x }));
      try {
        return await fn(op);
      } catch (err) {
        base.reservas = resCopia;
        base.cuentas = cuentasCopia;
        base.pagos = pagosCopia;
        throw err;
      }
    },
  } as unknown as ReservasModel;

  const bitacora = { registrar: vi.fn() };
  const tiempoReal = { emitir: vi.fn() };
  const servicio = new ReservasService(
    modelo,
    bitacora as unknown as BitacoraService,
    tiempoReal as unknown as EventosGateway,
  );
  return { base, servicio, bitacora, tiempoReal };
}

// ---------------------------------------------------------------------------
// Pruebas de Clientes y Cobro de Fiado
// ---------------------------------------------------------------------------

describe('ClientesService — CRUD, borrado lógico y cobro de fiado', () => {
  it('crea, busca, edita y detecta documento duplicado (409)', async () => {
    const { servicio } = crearEntornoClientes();

    const nuevo = await servicio.crear(CTX, {
      tipo: 'GRUPO',
      nombre: 'Club Los Tigres',
      telefono: '33450098',
      correo: null,
      tipoDocumento: 'NIT',
      numeroDocumento: '1029384015',
      complemento: null,
      razonSocial: 'Club Los Tigres',
      limiteCredito: 500,
      notas: 'Vienen los viernes',
    });
    expect(nuevo).toMatchObject({ nombre: 'Club Los Tigres', tipo: 'GRUPO', limiteCredito: 500, documento: '1029384015' });

    expect((await servicio.buscar(CTX, { buscar: '33450098' })).map((c) => c.nombre)).toEqual(['Club Los Tigres']);

    const editado = await servicio.actualizar(CTX, nuevo.id, { limiteCredito: 750 });
    expect(editado.limiteCredito).toBe(750);

    await expect(
      servicio.crear(CTX, {
        tipo: 'PERSONA',
        nombre: 'Duplicado',
        tipoDocumento: 'NIT',
        numeroDocumento: '1029384015',
        limiteCredito: 0,
      }),
    ).rejects.toMatchObject({ codigo: 'DOCUMENTO_DUPLICADO', estadoHttp: HttpStatus.CONFLICT });
  });

  it('cliente con fiado pendiente no se puede borrar (409); sin fiado sí hace borrado lógico', async () => {
    const { base, servicio } = crearEntornoClientes();
    base.cuentas.push({
      id: 'c-fiada-1',
      numero: 10,
      cliente_id: CLIENTE_ID,
      estado: 'CREDITO',
      abierta_en: INICIO,
      cerrada_en: luego(60),
      total: dec(100),
      total_pagado: dec(20),
      saldo: dec(80),
    });

    await expect(servicio.eliminar(CTX, CLIENTE_ID, luego(70))).rejects.toMatchObject({
      codigo: 'CLIENTE_CON_FIADO',
      estadoHttp: HttpStatus.CONFLICT,
    });
    expect(base.clientes[0]!.eliminado_en).toBeNull();

    // Sin deuda pendiente sí permite el borrado lógico
    base.cuentas[0]!.estado = 'COBRADA';
    base.cuentas[0]!.saldo = dec(0);
    await servicio.eliminar(CTX, CLIENTE_ID, luego(75));
    expect(base.clientes[0]!.estado).toBe('INACTIVO');
    expect(base.clientes[0]!.eliminado_en).toEqual(luego(75));
  });

  it('cobro de fiado parcial deja saldo correcto con es_cobro_de_fiado=true y el resto liquida la cuenta', async () => {
    const { base, servicio, tiempoReal } = crearEntornoClientes();
    base.cuentas.push(
      {
        id: 'c-f1',
        numero: 11,
        cliente_id: CLIENTE_ID,
        estado: 'CREDITO',
        abierta_en: INICIO,
        cerrada_en: luego(60),
        total: dec(60),
        total_pagado: dec(0),
        saldo: dec(60),
      },
      {
        id: 'c-f2',
        numero: 12,
        cliente_id: CLIENTE_ID,
        estado: 'CREDITO',
        abierta_en: luego(90),
        cerrada_en: luego(150),
        total: dec(40),
        total_pagado: dec(0),
        saldo: dec(40),
      },
    );

    // Cobro parcial de Bs 35 (paga con Bs 50 → cambio Bs 15): queda saldo 25 en c-f1 y 65 total
    const parcial = await servicio.cobrarFiado(
      CTX,
      CLIENTE_ID,
      { metodoPagoId: EFECTIVO_ID, monto: 35, montoRecibido: 50 },
      'clave-fiado-001',
      luego(160),
    );

    expect(parcial).toMatchObject({
      montoCobrado: 35,
      cambio: 15,
      saldoAnterior: 100,
      saldoRestante: 65,
      cuentasAfectadas: [{ cuentaId: 'c-f1', aplicado: 35, saldoRestante: 25, estado: 'CREDITO' }],
    });
    expect(base.pagos[0]).toMatchObject({
      es_cobro_de_fiado: true,
      estado: 'CONFIRMADO',
      monto: new Prisma.Decimal(35),
      cambio: new Prisma.Decimal(15),
    });
    expect(base.cuentas[0]!.saldo.toNumber()).toBe(25);
    expect(base.cuentas[0]!.estado).toBe('CREDITO');
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'caja:cambio', {});

    // Idempotencia: repetir la misma clave devuelve el mismo resultado sin duplicar pagos
    const repetido = await servicio.cobrarFiado(
      CTX,
      CLIENTE_ID,
      { metodoPagoId: EFECTIVO_ID, monto: 35, montoRecibido: 50 },
      'clave-fiado-001',
      luego(161),
    );
    expect(repetido).toEqual(parcial);
    expect(base.pagos).toHaveLength(1);

    // No permite cobrar más que el saldo restante (65)
    await expect(
      servicio.cobrarFiado(
        CTX,
        CLIENTE_ID,
        { metodoPagoId: EFECTIVO_ID, monto: 70 },
        'clave-fiado-002',
        luego(162),
      ),
    ).rejects.toMatchObject({ codigo: 'MONTO_EXCEDE_SALDO', estadoHttp: HttpStatus.BAD_REQUEST });

    // Segundo abono por Bs 65 (QR con referencia): liquida c-f1 (25) y c-f2 (40)
    const total = await servicio.cobrarFiado(
      CTX,
      CLIENTE_ID,
      { metodoPagoId: QR_ID, monto: 65, referencia: 'QR-991' },
      'clave-fiado-003',
      luego(165),
    );
    expect(total).toMatchObject({
      montoCobrado: 65,
      cambio: 0,
      saldoAnterior: 65,
      saldoRestante: 0,
      cuentasAfectadas: [
        { cuentaId: 'c-f1', aplicado: 25, saldoRestante: 0, estado: 'COBRADA' },
        { cuentaId: 'c-f2', aplicado: 40, saldoRestante: 0, estado: 'COBRADA' },
      ],
    });
    expect(base.pagos.filter((p) => p.es_cobro_de_fiado)).toHaveLength(3);
    expect(base.cuentas[0]!.estado).toBe('COBRADA');
    expect(base.cuentas[1]!.estado).toBe('COBRADA');

    const estadoCuenta = await servicio.obtener(CTX, CLIENTE_ID);
    expect(estadoCuenta.saldoTotal).toBe(0);
    expect(estadoCuenta.cuentasPendientes).toHaveLength(0);
    expect(estadoCuenta.historial).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// Pruebas de Reservas y traducción de solape
// ---------------------------------------------------------------------------

describe('ReservasService — agenda, seña, solape 409 y estados', () => {
  const baseReserva = {
    mesaId: MESA_ID,
    clienteId: CLIENTE_ID,
    nombreContacto: 'Carla M.',
    telefonoContacto: '77123456',
    iniciaEn: luego(60).toISOString(),
    terminaEn: luego(180).toISOString(),
    personas: 4,
    estado: 'CONFIRMADA' as const,
    notas: 'Mesa cerca de la barra',
  };

  it('crea reserva con seña real en el turno, lista el día y rechaza solape con 409', async () => {
    const { base, servicio, tiempoReal } = crearEntornoReservas();

    const creada = await servicio.crear(
      CTX,
      { ...baseReserva, sena: { monto: 50, metodoPagoId: EFECTIVO_ID, montoRecibido: 100 } },
      INICIO,
    );

    expect(creada).toMatchObject({
      nombreContacto: 'Carla M.',
      montoSena: 50,
      estado: 'CONFIRMADA',
    });
    expect(base.pagos).toHaveLength(1);
    expect(base.cuentas[0]).toMatchObject({ origen: 'MOSTRADOR', mesa_id: null, estado: 'COBRADA', reserva_id: creada.id });
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'salon:mesa', { mesaId: MESA_ID });
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'caja:cambio', {});

    // Choque de horario en la misma mesa → 409
    await expect(
      servicio.crear(
        CTX,
        {
          ...baseReserva,
          nombreContacto: 'Otro grupo',
          iniciaEn: luego(120).toISOString(),
          terminaEn: luego(240).toISOString(),
        },
        INICIO,
      ),
    ).rejects.toMatchObject({ codigo: 'RESERVA_SOLAPADA', estadoHttp: HttpStatus.CONFLICT });

    // Agenda del día
    const agenda = await servicio.listar(CTX, { fecha: '2026-11-28' }, INICIO);
    expect(agenda.reservas).toHaveLength(1);
    expect(agenda.mesas).toHaveLength(2);
  });

  it('traduce el error de exclusión de PostgreSQL (23P01 / reserva_sin_solape) a 409 claro', async () => {
    const { base, servicio } = crearEntornoReservas();
    base.simularErrorExclusivoEnCreate = true;

    await expect(servicio.crear(CTX, baseReserva, INICIO)).rejects.toMatchObject({
      codigo: 'RESERVA_SOLAPADA',
      estadoHttp: HttpStatus.CONFLICT,
    });

    const pgError = Object.assign(
      new Error('conflicting key value violates exclusion constraint "reserva_sin_solape"'),
      { code: '23P01' },
    );
    expect(esErrorSolapeReserva(pgError)).toBe(true);

    // También en el filtro global de errores HTTP
    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as unknown as ArgumentsHost;
    new FiltroErrores().catch(pgError, host);
    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ codigo: 'RESERVA_SOLAPADA' }));
  });

  it('permite editar, cancelar y marcar no-show; una cancelada libera el horario', async () => {
    const { servicio } = crearEntornoReservas();
    const r1 = await servicio.crear(CTX, baseReserva, INICIO);

    const editada = await servicio.actualizar(CTX, r1.id, { mesaId: OTRA_MESA_ID, personas: 6 });
    expect(editada.mesa.id).toBe(OTRA_MESA_ID);
    expect(editada.personas).toBe(6);

    const cancelada = await servicio.cancelar(CTX, r1.id);
    expect(cancelada.estado).toBe('CANCELADA');

    // No se puede editar ni volver a cancelar
    await expect(servicio.actualizar(CTX, r1.id, { personas: 2 })).rejects.toMatchObject({
      codigo: 'RESERVA_NO_VIGENTE',
      estadoHttp: HttpStatus.CONFLICT,
    });
    await expect(servicio.marcarNoShow(CTX, r1.id)).rejects.toMatchObject({
      codigo: 'RESERVA_NO_VIGENTE',
      estadoHttp: HttpStatus.CONFLICT,
    });

    // Como se canceló, el mismo horario vuelve a estar libre en OTRA_MESA_ID
    const r2 = await servicio.crear(CTX, { ...baseReserva, mesaId: OTRA_MESA_ID }, INICIO);
    const noShow = await servicio.marcarNoShow(CTX, r2.id);
    expect(noShow.estado).toBe('NO_ASISTIO');
  });
});

// ---------------------------------------------------------------------------
// Pruebas de enlace: abrir una mesa reservada → enlaza reserva_id y CUMPLIDA
// ---------------------------------------------------------------------------

describe('Abrir mesa reservada', () => {
  it('enlaza reserva_id y cliente_id en la cuenta y marca la reserva como CUMPLIDA', async () => {
    const { base, sesiones, tiempoReal } = crearEntorno();
    base.reservas.push({
      id: RESERVA_ID_1,
      mesa_id: MESA_ID,
      cliente_id: CLIENTE_ID,
      personas: 4,
      estado: 'CONFIRMADA',
      inicia_en: luego(30),
      termina_en: luego(150),
    });

    const abierta = await sesiones.abrir(CTX, MESA_ID, { modalidad: 'LIBRE' }, INICIO);

    expect(abierta.reservaId).toBe(RESERVA_ID_1);
    expect(base.cuentas[0]).toMatchObject({ reserva_id: RESERVA_ID_1, cliente_id: CLIENTE_ID });
    expect(base.sesiones[0]!.jugadores).toBe(4);
    expect(base.reservas[0]!.estado).toBe('CUMPLIDA');
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC_ID, 'reservas:cambio', { reservaId: RESERVA_ID_1 });
  });

  it('también enlaza y cumple reserva en mesa de solo consumo y rechaza reserva ya cancelada', async () => {
    const { base, cuentas } = crearEntorno();
    base.reservas.push(
      {
        id: RESERVA_ID_1,
        mesa_id: BARRA_ID,
        cliente_id: CLIENTE_ID,
        personas: 6,
        estado: 'PENDIENTE',
        inicia_en: luego(15),
        termina_en: luego(120),
      },
      {
        id: RESERVA_ID_2,
        mesa_id: BARRA_ID,
        cliente_id: null,
        personas: 2,
        estado: 'CANCELADA',
        inicia_en: luego(15),
        termina_en: luego(120),
      },
    );

    await expect(
      cuentas.crearConsumo(CTX, { mesaId: BARRA_ID, reservaId: RESERVA_ID_2 }, INICIO),
    ).rejects.toMatchObject({ codigo: 'RESERVA_NO_VIGENTE', estadoHttp: HttpStatus.CONFLICT });

    const creada = await cuentas.crearConsumo(CTX, { mesaId: BARRA_ID, reservaId: RESERVA_ID_1 }, INICIO);
    expect(creada.reservaId).toBe(RESERVA_ID_1);
    expect(base.cuentas[0]).toMatchObject({ reserva_id: RESERVA_ID_1, cliente_id: CLIENTE_ID });
    expect(base.reservas[0]!.estado).toBe('CUMPLIDA');
  });
});
