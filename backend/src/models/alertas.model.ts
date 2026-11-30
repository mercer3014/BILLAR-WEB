import { Injectable } from '@nestjs/common';
import { NoEncontrado } from '../errors/error-negocio.js';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

export interface SucursalMeta {
  id: string;
  nombre: string;
  zonaHoraria: string;
}

export interface CuentaSinMesaFila {
  id: string;
  numero: number;
  abiertaEn: Date;
  saldo: Prisma.Decimal;
  sucursalId: string;
  sucursalNombre: string;
  esDivision: boolean;
}

export interface PagoTurnoLectura {
  monto: Prisma.Decimal;
  estado: 'CONFIRMADO' | 'PENDIENTE' | 'RECHAZADO' | 'REVERTIDO';
  afectaEfectivo: boolean;
}

export interface MovimientoTurnoLectura {
  cajaId: string;
  tipo: string;
  direccion: 'ENTRADA' | 'SALIDA';
  monto: Prisma.Decimal;
  origen: 'CAJA' | 'BANCO';
  estado: 'REGISTRADO' | 'ANULADO';
}

export interface TurnoAbiertoFila {
  id: string;
  sucursalId: string;
  sucursalNombre: string;
  cajaId: string;
  caja: string;
  cajero: string;
  abiertoEn: Date;
  fondoInicial: Prisma.Decimal;
  pagos: PagoTurnoLectura[];
  movimientos: MovimientoTurnoLectura[];
}

export interface CierreFila {
  id: string;
  sucursalId: string;
  sucursalNombre: string;
  caja: string;
  cajero: string;
  cerradoEn: Date;
  diferencia: Prisma.Decimal;
}

export interface PagoVentanaFila {
  cuentaId: string;
  sucursalId: string;
  fecha: Date;
  monto: Prisma.Decimal;
  estado: 'CONFIRMADO' | 'PENDIENTE';
}

export interface ItemVentanaFila {
  cuentaId: string;
  sucursalId: string;
  tipo: string;
  subtotal: Prisma.Decimal;
}

const persona = { select: { nombres: true, apellidos: true } } as const;

function nombrePersona(p: { nombres: string; apellidos: string | null } | null | undefined): string {
  if (!p) return 'Sin nombre';
  const nombre = [p.nombres, p.apellidos].filter(Boolean).join(' ').trim();
  return nombre || 'Sin nombre';
}

/**
 * CAPA MODEL: lecturas que el salón, la caja, los reportes y las ventas no entregan juntas.
 * El listado de ventas pagina por jornada; aquí hacen falta todas las cuentas abiertas sin mesa.
 * Los reportes cortan por día contable completo; aquí el corte es la hora del reloj.
 * Toda consulta filtra por los ids de sucursal que ya resolvió el servicio.
 */
@Injectable()
export class AlertasModel {
  constructor(private readonly db: PrismaService) {}

  async idsSucursalesOrganizacion(organizacionId: string): Promise<string[]> {
    const filas = await this.db.sucursal.findMany({
      where: { organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      select: { id: true },
    });
    return filas.map((f) => f.id);
  }

  async exigirSucursalOrganizacion(organizacionId: string, sucursalId: string): Promise<{ id: string }> {
    const s = await this.db.sucursal.findFirst({
      where: { id: sucursalId, organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      select: { id: true },
    });
    if (!s) throw new NoEncontrado('La sucursal');
    return s;
  }

  async metaSucursales(ids: string[]): Promise<SucursalMeta[]> {
    if (ids.length === 0) return [];
    const filas = await this.db.sucursal.findMany({
      where: { id: { in: ids } },
      select: { id: true, nombre: true, zona_horaria: true },
      orderBy: { nombre: 'asc' },
    });
    return filas.map((f) => ({ id: f.id, nombre: f.nombre, zonaHoraria: f.zona_horaria }));
  }

  /** Cuentas abiertas de mostrador o de una división: no tienen mesa. */
  async cuentasSinMesa(sucursalIds: string[]): Promise<CuentaSinMesaFila[]> {
    if (sucursalIds.length === 0) return [];
    const filas = await this.db.cuenta.findMany({
      where: {
        sucursal_id: { in: sucursalIds },
        estado: 'ABIERTA',
        origen: 'MOSTRADOR',
        mesa_id: null,
      },
      select: {
        id: true,
        numero: true,
        abierta_en: true,
        saldo: true,
        sucursal_id: true,
        cuenta_origen_id: true,
        sucursal: { select: { nombre: true } },
      },
      orderBy: { abierta_en: 'asc' },
    });
    return filas.map((f) => ({
      id: f.id,
      numero: f.numero,
      abiertaEn: f.abierta_en,
      saldo: f.saldo,
      sucursalId: f.sucursal_id,
      sucursalNombre: f.sucursal.nombre,
      esDivision: f.cuenta_origen_id != null,
    }));
  }

  /** Turnos abiertos con los insumos del efectivo esperado (la fórmula vive en la caja). */
  async turnosAbiertos(sucursalIds: string[]): Promise<TurnoAbiertoFila[]> {
    if (sucursalIds.length === 0) return [];
    const filas = await this.db.turnoCaja.findMany({
      where: { sucursal_id: { in: sucursalIds }, estado: { in: ['ABIERTO', 'EN_ARQUEO'] } },
      select: {
        id: true,
        sucursal_id: true,
        caja_id: true,
        abierto_en: true,
        fondo_inicial: true,
        caja: { select: { nombre: true } },
        cajero: { select: { persona } },
        sucursal: { select: { nombre: true } },
        pagos: {
          where: { anulado_en: null },
          select: {
            monto: true,
            estado: true,
            metodo_pago: { select: { afecta_efectivo: true } },
          },
        },
        movimientos: {
          select: {
            caja_id: true,
            tipo: true,
            direccion: true,
            monto: true,
            origen: true,
            estado: true,
          },
        },
      },
      orderBy: { abierto_en: 'asc' },
    });
    return filas.map((f) => ({
      id: f.id,
      sucursalId: f.sucursal_id,
      sucursalNombre: f.sucursal.nombre,
      cajaId: f.caja_id,
      caja: f.caja.nombre,
      cajero: nombrePersona(f.cajero.persona),
      abiertoEn: f.abierto_en,
      fondoInicial: f.fondo_inicial,
      pagos: f.pagos.map((p) => ({
        monto: p.monto,
        estado: p.estado,
        afectaEfectivo: p.metodo_pago.afecta_efectivo,
      })),
      movimientos: f.movimientos.map((m) => ({
        cajaId: m.caja_id,
        tipo: m.tipo,
        direccion: m.direccion,
        monto: m.monto,
        origen: m.origen,
        estado: m.estado,
      })),
    }));
  }

  /** El cierre más reciente del alcance, con la diferencia de su último arqueo de turno. */
  async ultimoCierre(sucursalIds: string[]): Promise<CierreFila | null> {
    if (sucursalIds.length === 0) return null;
    const fila = await this.db.turnoCaja.findFirst({
      where: {
        sucursal_id: { in: sucursalIds },
        estado: { in: ['CERRADO', 'CERRADO_CON_DIFERENCIA'] },
        cerrado_en: { not: null },
      },
      orderBy: { cerrado_en: 'desc' },
      select: {
        id: true,
        sucursal_id: true,
        cerrado_en: true,
        caja: { select: { nombre: true } },
        cajero: { select: { persona } },
        sucursal: { select: { nombre: true } },
        arqueos: {
          where: { tipo: 'CIERRE_TURNO' },
          orderBy: { version: 'desc' },
          take: 1,
          select: { diferencia: true },
        },
      },
    });
    const diferencia = fila?.arqueos[0]?.diferencia;
    if (!fila?.cerrado_en || diferencia == null) return null;
    return {
      id: fila.id,
      sucursalId: fila.sucursal_id,
      sucursalNombre: fila.sucursal.nombre,
      caja: fila.caja.nombre,
      cajero: nombrePersona(fila.cajero.persona),
      cerradoEn: fila.cerrado_en,
      diferencia,
    };
  }

  /** Pagos del tramo que cubre ayer y hoy. El servicio recorta a la misma hora. */
  async pagosEntre(sucursalIds: string[], desde: Date, hasta: Date): Promise<PagoVentanaFila[]> {
    if (sucursalIds.length === 0) return [];
    const filas = await this.db.pago.findMany({
      where: {
        sucursal_id: { in: sucursalIds },
        anulado_en: null,
        estado: { in: ['CONFIRMADO', 'PENDIENTE'] },
        fecha: { gte: desde, lte: hasta },
      },
      select: { cuenta_id: true, sucursal_id: true, fecha: true, monto: true, estado: true },
    });
    return filas.flatMap((f) => {
      if (f.estado !== 'CONFIRMADO' && f.estado !== 'PENDIENTE') return [];
      return [{ cuentaId: f.cuenta_id, sucursalId: f.sucursal_id, fecha: f.fecha, monto: f.monto, estado: f.estado }];
    });
  }

  async itemsDeCuentas(sucursalIds: string[], cuentaIds: string[]): Promise<ItemVentanaFila[]> {
    if (sucursalIds.length === 0 || cuentaIds.length === 0) return [];
    const filas = await this.db.itemCuenta.groupBy({
      by: ['cuenta_id', 'sucursal_id', 'tipo'],
      where: {
        sucursal_id: { in: sucursalIds },
        cuenta_id: { in: cuentaIds },
        estado: 'ACTIVO',
      },
      _sum: { subtotal: true },
    });
    return filas.map((f) => ({
      cuentaId: f.cuenta_id,
      sucursalId: f.sucursal_id,
      tipo: f.tipo,
      subtotal: f._sum.subtotal ?? new Prisma.Decimal(0),
    }));
  }
}
