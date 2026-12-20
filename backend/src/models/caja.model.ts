import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

const persona = { select: { persona: { select: { nombres: true, apellidos: true } } } } satisfies Prisma.UsuarioDefaultArgs;

const seleccionTurno = {
  id: true,
  numero: true,
  estado: true,
  caja_id: true,
  jornada_id: true,
  cajero_id: true,
  cerrado_por_id: true,
  fondo_inicial: true,
  fondo_siguiente: true,
  abierto_en: true,
  cerrado_en: true,
  caja: { select: { nombre: true, fondo_estandar: true } },
  jornada: { select: { fecha_operativa: true } },
  cajero: persona,
  sucursal: { select: { nombre: true, configuracion_ticket: { select: { nombre_negocio: true } } } },
} satisfies Prisma.TurnoCajaSelect;

const seleccionPago = {
  id: true,
  cuenta_id: true,
  monto: true,
  estado: true,
  referencia: true,
  fecha: true,
  metodo_pago: { select: { codigo: true, nombre: true, afecta_efectivo: true, orden: true } },
  cuenta: { select: { numero: true, mesa: { select: { nombre: true } } } },
} satisfies Prisma.PagoSelect;

const seleccionMovimiento = {
  id: true,
  tipo: true,
  direccion: true,
  monto: true,
  origen: true,
  concepto: true,
  estado: true,
  fecha: true,
  motivo: { select: { nombre: true } },
  registrado_por: persona,
  autorizado_por: persona,
} satisfies Prisma.MovimientoCajaSelect;

const seleccionArqueo = {
  id: true,
  version: true,
  efectivo_esperado: true,
  efectivo_contado: true,
  diferencia: true,
  dentro_tolerancia: true,
  estado: true,
} satisfies Prisma.ArqueoSelect;

const seleccionMotivo = {
  id: true,
  tipo: true,
  nombre: true,
  monto_requiere_autorizacion: true,
} satisfies Prisma.MotivoMovimientoSelect;

/** Turno cerrado para el historial: su último conteo de cierre trae esperado, contado y diferencia. */
const seleccionTurnoCerrado = {
  id: true,
  numero: true,
  estado: true,
  abierto_en: true,
  cerrado_en: true,
  fondo_inicial: true,
  caja: { select: { nombre: true } },
  jornada: { select: { fecha_operativa: true } },
  cajero: persona,
  cerrado_por: persona,
  arqueos: {
    where: { tipo: 'CIERRE_TURNO' },
    orderBy: { version: 'desc' },
    take: 1,
    select: { efectivo_esperado: true, efectivo_contado: true, diferencia: true, dentro_tolerancia: true },
  },
} satisfies Prisma.TurnoCajaSelect;

/** Arqueo con el que se cerró un turno, para volver a mostrar su reporte Z. */
const seleccionArqueoCierre = {
  id: true,
  version: true,
  efectivo_contado: true,
  diferencia: true,
  dentro_tolerancia: true,
  comentario: true,
  hash_reporte: true,
  aprobado_por: persona,
} satisfies Prisma.ArqueoSelect;

export type TurnoCajaFila = Prisma.TurnoCajaGetPayload<{ select: typeof seleccionTurno }>;
export type TurnoCerradoFila = Prisma.TurnoCajaGetPayload<{ select: typeof seleccionTurnoCerrado }>;
export type ArqueoCierreFila = Prisma.ArqueoGetPayload<{ select: typeof seleccionArqueoCierre }>;
export type PagoTurnoFila = Prisma.PagoGetPayload<{ select: typeof seleccionPago }>;
export type MovimientoFila = Prisma.MovimientoCajaGetPayload<{ select: typeof seleccionMovimiento }>;
export type ArqueoFila = Prisma.ArqueoGetPayload<{ select: typeof seleccionArqueo }>;
export type MotivoFila = Prisma.MotivoMovimientoGetPayload<{ select: typeof seleccionMotivo }>;

export interface SucursalCajaFila {
  zona_horaria: string;
  hora_corte_jornada: Date;
}

export interface CajaFila {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  fondo_estandar: Prisma.Decimal;
  /** Fondo que dejó el último turno cerrado */
  fondo_anterior: Prisma.Decimal | null;
}

export interface DenominacionFila {
  id: string;
  valor: Prisma.Decimal;
  tipo: 'BILLETE' | 'MONEDA';
  etiqueta: string;
}

export interface CuentaAbiertaFila {
  id: string;
  numero: number;
  mesa: { nombre: string } | null;
}

export interface DetalleConteo {
  denominacion_id: string;
  cantidad: number;
  subtotal: Prisma.Decimal;
}

/** Los datos nuevos llegan sin `sucursal_id`: lo pone siempre la transacción. */
type SinSucursal<T> = Omit<T, 'sucursal_id'>;

export type DatosMovimiento = Pick<
  Prisma.MovimientoCajaUncheckedCreateInput,
  'turno_id' | 'caja_id' | 'tipo' | 'direccion' | 'motivo_id' | 'monto' | 'concepto' | 'registrado_por_id' | 'autorizado_por_id' | 'fecha'
>;

/**
 * Lecturas y escrituras de caja dentro de una transacción, atadas a una sucursal.
 * Los métodos `bloquear*` dejan la fila tomada hasta que la transacción termina.
 */
export interface OperacionesCaja {
  /** Pone en fila las aperturas de la sucursal: dos a la vez no pueden abrir dos turnos */
  bloquearSucursal(): Promise<SucursalCajaFila | null>;
  /** Turno ABIERTO o EN_ARQUEO de la sucursal */
  turnoVigente(): Promise<TurnoCajaFila | null>;
  leerTurno(turnoId: string): Promise<TurnoCajaFila | null>;
  /** Espera a los cobros en curso y frena los nuevos: el esperado no cambia mientras se calcula */
  bloquearTurno(turnoId: string): Promise<TurnoCajaFila | null>;
  /** Cajas donde se puede abrir un turno (mostrador y barra; no la caja fuerte) */
  cajasOperativas(): Promise<CajaFila[]>;
  cajaFuerte(): Promise<{ id: string; nombre: string } | null>;
  denominaciones(): Promise<DenominacionFila[]>;

  jornadaAbierta(): Promise<{ id: string; fecha_operativa: Date } | null>;
  jornadaDeFecha(fecha: Date): Promise<{ id: string; fecha_operativa: Date } | null>;
  crearJornada(fecha: Date, ahora: Date): Promise<{ id: string; fecha_operativa: Date }>;
  cerrarJornada(jornadaId: string, ahora: Date): Promise<void>;
  reabrirJornada(jornadaId: string): Promise<void>;

  siguienteNumeroTurno(): Promise<number>;
  crearTurno(datos: SinSucursal<Prisma.TurnoCajaUncheckedCreateInput>): Promise<{ id: string; numero: number }>;
  actualizarTurno(turnoId: string, datos: Prisma.TurnoCajaUncheckedUpdateManyInput): Promise<void>;
  crearConteo(datos: Omit<Prisma.ConteoCajaUncheckedCreateInput, 'detalles'>, detalles: DetalleConteo[]): Promise<void>;
  /** Billetes y monedas contados en un arqueo */
  conteoDeArqueo(arqueoId: string): Promise<{ cantidad: number; subtotal: Prisma.Decimal; denominacion: { etiqueta: string; valor: Prisma.Decimal } }[]>;

  pagosDelTurno(turnoId: string): Promise<PagoTurnoFila[]>;
  /** Movimientos que cambian la gaveta del turno (no la entrada en la caja fuerte) */
  movimientosDelTurno(turnoId: string, cajaId: string): Promise<MovimientoFila[]>;
  /** Costo valorizado total de mermas y consumos internos registrados en este turno. */
  costoMermasDelTurno(turnoId: string): Promise<Prisma.Decimal>;
  cuentasAbiertasDelTurno(turnoId: string): Promise<CuentaAbiertaFila[]>;
  motivos(organizacionId: string): Promise<MotivoFila[]>;
  crearMovimiento(datos: DatosMovimiento): Promise<MovimientoFila>;
  /** Dos filas enlazadas: salida de la gaveta y entrada en la caja fuerte. Devuelve la salida. */
  crearSangria(salida: DatosMovimiento, cajaFuerteId: string): Promise<MovimientoFila>;

  parametro(clave: string): Promise<Prisma.JsonValue | null>;
  ultimoArqueo(turnoId: string): Promise<ArqueoFila | null>;
  /** Último conteo de cierre de un turno, con comentario, huella y quién aprobó la diferencia */
  arqueoDeCierre(turnoId: string): Promise<ArqueoCierreFila | null>;
  crearArqueo(datos: SinSucursal<Prisma.ArqueoUncheckedCreateInput>): Promise<{ id: string }>;
  actualizarArqueo(arqueoId: string, datos: Prisma.ArqueoUncheckedUpdateManyInput): Promise<void>;
  nombreUsuario(usuarioId: string): Promise<string>;

  /** Falla con P2002 si la clave ya existe (o la está usando otra transacción, tras esperarla). */
  reservarClave(datos: SinSucursal<Prisma.ClaveIdempotenciaUncheckedCreateInput>): Promise<void>;
  guardarRespuestaClave(clave: string, respuesta: Prisma.InputJsonValue): Promise<void>;
}

/**
 * CAPA MODEL: caja, turnos, conteos, movimientos y arqueos. Sin reglas de negocio, sin HTTP.
 * Toda consulta recibe `sucursalId` y filtra por él (aislamiento entre sucursales).
 */
@Injectable()
export class CajaModel {
  constructor(private readonly db: PrismaService) {}

  buscarClave(sucursalId: string, clave: string): Promise<{ hash_solicitud: string; respuesta: Prisma.JsonValue } | null> {
    return this.db.claveIdempotencia.findFirst({
      where: { sucursal_id: sucursalId, clave },
      select: { hash_solicitud: true, respuesta: true },
    });
  }

  /**
   * Turnos cerrados de la sucursal, del más reciente al más antiguo.
   * `despuesDe` es el id del último turno de la página anterior.
   */
  turnosCerrados(sucursalId: string, limite: number, despuesDe?: string): Promise<TurnoCerradoFila[]> {
    return this.db.turnoCaja.findMany({
      where: { sucursal_id: sucursalId, estado: { in: ['CERRADO', 'CERRADO_CON_DIFERENCIA'] } },
      select: seleccionTurnoCerrado,
      orderBy: [{ cerrado_en: 'desc' }, { id: 'desc' }],
      take: limite,
      ...(despuesDe ? { cursor: { id: despuesDe }, skip: 1 } : {}),
    });
  }

  /** Todo lo que haga `fn` se confirma junto, o no se confirma nada. */
  transaccion<T>(sucursalId: string, fn: (op: OperacionesCaja) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesCaja {
  const leerTurno = (turnoId: string) =>
    tx.turnoCaja.findFirst({ where: { id: turnoId, sucursal_id: sucursalId }, select: seleccionTurno });

  return {
    async bloquearSucursal() {
      // NO KEY UPDATE: no estorba a las filas que solo apuntan a la sucursal
      await tx.$queryRaw`SELECT id FROM sucursal WHERE id = ${sucursalId}::uuid FOR NO KEY UPDATE`;
      return tx.sucursal.findFirst({
        where: { id: sucursalId, estado: 'ACTIVO', eliminado_en: null },
        select: { zona_horaria: true, hora_corte_jornada: true },
      });
    },

    turnoVigente() {
      return tx.turnoCaja.findFirst({
        where: { sucursal_id: sucursalId, estado: { in: ['ABIERTO', 'EN_ARQUEO'] } },
        select: seleccionTurno,
        orderBy: { abierto_en: 'desc' },
      });
    },

    leerTurno,

    async bloquearTurno(turnoId) {
      await tx.$queryRaw`
        SELECT id FROM turno_caja WHERE id = ${turnoId}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return leerTurno(turnoId);
    },

    async cajasOperativas() {
      const cajas = await tx.caja.findMany({
        where: { sucursal_id: sucursalId, estado: 'ACTIVO', tipo: { in: ['MOSTRADOR', 'BARRA'] } },
        select: {
          id: true,
          codigo: true,
          nombre: true,
          tipo: true,
          fondo_estandar: true,
          turnos: {
            where: { sucursal_id: sucursalId, estado: { in: ['CERRADO', 'CERRADO_CON_DIFERENCIA'] } },
            select: { fondo_siguiente: true },
            orderBy: { cerrado_en: 'desc' },
            take: 1,
          },
        },
        // El mostrador va primero: es la caja que se abre por defecto
        orderBy: [{ tipo: 'asc' }, { codigo: 'asc' }],
      });
      return cajas.map(({ turnos, ...caja }) => ({ ...caja, fondo_anterior: turnos[0]?.fondo_siguiente ?? null }));
    },

    cajaFuerte() {
      return tx.caja.findFirst({
        where: { sucursal_id: sucursalId, estado: 'ACTIVO', tipo: 'TESORERIA' },
        select: { id: true, nombre: true },
        orderBy: { codigo: 'asc' },
      });
    },

    denominaciones() {
      return tx.denominacion.findMany({
        where: { moneda: 'BOB', estado: 'ACTIVO' },
        select: { id: true, valor: true, tipo: true, etiqueta: true },
        orderBy: { valor: 'desc' },
      });
    },

    jornadaAbierta() {
      return tx.jornada.findFirst({
        where: { sucursal_id: sucursalId, estado: { in: ['ABIERTA', 'REABIERTA'] } },
        select: { id: true, fecha_operativa: true },
      });
    },

    jornadaDeFecha(fecha) {
      return tx.jornada.findFirst({
        where: { sucursal_id: sucursalId, fecha_operativa: fecha },
        select: { id: true, fecha_operativa: true },
      });
    },

    crearJornada(fecha, ahora) {
      return tx.jornada.create({
        data: { sucursal_id: sucursalId, fecha_operativa: fecha, abierta_en: ahora },
        select: { id: true, fecha_operativa: true },
      });
    },

    async cerrarJornada(jornadaId, ahora) {
      await tx.jornada.updateMany({
        where: { id: jornadaId, sucursal_id: sucursalId },
        data: { estado: 'CERRADA', cerrada_en: ahora, version_cierre: { increment: 1 } },
      });
    },

    async reabrirJornada(jornadaId) {
      await tx.jornada.updateMany({
        where: { id: jornadaId, sucursal_id: sucursalId },
        data: { estado: 'REABIERTA', cerrada_en: null },
      });
    },

    async siguienteNumeroTurno() {
      const fila = await tx.correlativo.upsert({
        where: { sucursal_id_tipo: { sucursal_id: sucursalId, tipo: 'TURNO' } },
        create: { sucursal_id: sucursalId, tipo: 'TURNO', ultimo_numero: 1 },
        update: { ultimo_numero: { increment: 1 } },
        select: { ultimo_numero: true },
      });
      return fila.ultimo_numero;
    },

    crearTurno(datos) {
      return tx.turnoCaja.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true, numero: true } });
    },

    async actualizarTurno(turnoId, datos) {
      await tx.turnoCaja.updateMany({
        where: { id: turnoId, sucursal_id: sucursalId },
        data: { ...datos, version: { increment: 1 } },
      });
    },

    async crearConteo(datos, detalles) {
      await tx.conteoCaja.create({ data: { ...datos, detalles: { createMany: { data: detalles } } } });
    },

    conteoDeArqueo(arqueoId) {
      return tx.conteoCajaDetalle.findMany({
        where: { conteo: { arqueo_id: arqueoId, turno: { sucursal_id: sucursalId } } },
        select: { cantidad: true, subtotal: true, denominacion: { select: { etiqueta: true, valor: true } } },
        orderBy: { denominacion: { valor: 'desc' } },
      });
    },

    pagosDelTurno(turnoId) {
      return tx.pago.findMany({
        where: { sucursal_id: sucursalId, turno_id: turnoId },
        select: seleccionPago,
        orderBy: { fecha: 'asc' },
      });
    },

    movimientosDelTurno(turnoId, cajaId) {
      return tx.movimientoCaja.findMany({
        where: { sucursal_id: sucursalId, turno_id: turnoId, caja_id: cajaId },
        select: seleccionMovimiento,
        orderBy: [{ fecha: 'asc' }, { id: 'asc' }],
      });
    },

    async costoMermasDelTurno(turnoId) {
      const filas = await tx.movimientoInventario.findMany({
        where: {
          sucursal_id: sucursalId,
          turno_id: turnoId,
          tipo: { in: ['MERMA', 'CONSUMO_INTERNO'] },
          cantidad: { lt: 0 },
        },
        select: { cantidad: true, costo_unitario: true },
      });
      return filas.reduce(
        (suma, f) => suma.plus(f.cantidad.abs().mul(f.costo_unitario)),
        new Prisma.Decimal(0),
      );
    },

    cuentasAbiertasDelTurno(turnoId) {
      return tx.cuenta.findMany({
        where: { sucursal_id: sucursalId, turno_id: turnoId, estado: 'ABIERTA' },
        select: { id: true, numero: true, mesa: { select: { nombre: true } } },
        orderBy: { numero: 'asc' },
      });
    },

    motivos(organizacionId) {
      return tx.motivoMovimiento.findMany({
        where: { organizacion_id: organizacionId, estado: 'ACTIVO' },
        select: seleccionMotivo,
        orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }],
      });
    },

    crearMovimiento(datos) {
      return tx.movimientoCaja.create({ data: { ...datos, sucursal_id: sucursalId }, select: seleccionMovimiento });
    },

    async crearSangria(salida, cajaFuerteId) {
      const idSalida = uuidV7();
      const idEntrada = uuidV7();
      const comun = { ...salida, sucursal_id: sucursalId };
      // Una sola sentencia: cada fila apunta a la otra y la base exige el par desde el inicio
      await tx.movimientoCaja.createMany({
        data: [
          { ...comun, id: idSalida, caja_destino_id: cajaFuerteId, movimiento_par_id: idEntrada },
          {
            ...comun,
            id: idEntrada,
            caja_id: cajaFuerteId,
            tipo: 'SANGRIA_ENTRADA',
            direccion: 'ENTRADA',
            caja_destino_id: null,
            movimiento_par_id: idSalida,
          },
        ],
      });
      return tx.movimientoCaja.findFirstOrThrow({
        where: { id: idSalida, sucursal_id: sucursalId },
        select: seleccionMovimiento,
      });
    },

    async parametro(clave) {
      const fila = await tx.parametroSucursal.findFirst({
        where: { sucursal_id: sucursalId, clave },
        select: { valor: true },
      });
      return fila?.valor ?? null;
    },

    ultimoArqueo(turnoId) {
      return tx.arqueo.findFirst({
        where: { sucursal_id: sucursalId, turno_id: turnoId, tipo: 'CIERRE_TURNO' },
        select: seleccionArqueo,
        orderBy: { version: 'desc' },
      });
    },

    arqueoDeCierre(turnoId) {
      return tx.arqueo.findFirst({
        where: { sucursal_id: sucursalId, turno_id: turnoId, tipo: 'CIERRE_TURNO' },
        select: seleccionArqueoCierre,
        orderBy: { version: 'desc' },
      });
    },

    crearArqueo(datos) {
      return tx.arqueo.create({ data: { ...datos, sucursal_id: sucursalId }, select: { id: true } });
    },

    async actualizarArqueo(arqueoId, datos) {
      await tx.arqueo.updateMany({ where: { id: arqueoId, sucursal_id: sucursalId }, data: datos });
    },

    async nombreUsuario(usuarioId) {
      const usuario = await tx.usuario.findUnique({ where: { id: usuarioId }, ...persona });
      return usuario ? nombreDe(usuario) : '';
    },

    async reservarClave(datos) {
      await tx.claveIdempotencia.create({ data: { ...datos, sucursal_id: sucursalId } });
    },

    async guardarRespuestaClave(clave, respuesta) {
      await tx.claveIdempotencia.update({
        where: { sucursal_id_clave: { sucursal_id: sucursalId, clave } },
        data: { respuesta },
      });
    },
  };
}

export function nombreDe(usuario: { persona: { nombres: string; apellidos: string | null } }): string {
  return [usuario.persona.nombres, usuario.persona.apellidos].filter(Boolean).join(' ');
}

/** UUID v7 (como los de la base), para enlazar dos filas antes de insertarlas. */
function uuidV7(): string {
  const bytes = randomBytes(16);
  bytes.writeUIntBE(Date.now(), 0, 6);
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const h = bytes.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
