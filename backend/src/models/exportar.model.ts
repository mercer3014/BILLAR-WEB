import { Injectable } from '@nestjs/common';
import type { ClaseMerma, ExportarProductos } from '@taco/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const LOTE = 150;

const seleccionProductoExport = {
  id: true,
  codigo: true,
  codigo_barras: true,
  nombre: true,
  descripcion: true,
  tipo: true,
  precio_venta: true,
  costo_promedio: true,
  controla_stock: true,
  stock_actual: true,
  stock_minimo: true,
  estado: true,
  creado_en: true,
  actualizado_en: true,
  categoria: { select: { nombre: true } },
  unidad_medida: { select: { abreviatura: true, nombre: true } },
  imagen: { select: { id: true, ruta: true } },
  componentes: {
    select: {
      cantidad: true,
      componente: { select: { codigo: true, nombre: true } },
    },
    orderBy: { componente: { nombre: 'asc' } },
  },
  presentaciones: {
    where: { estado: 'ACTIVO' },
    select: { nombre: true, factor: true, codigo_barras: true },
    orderBy: { nombre: 'asc' },
  },
} satisfies Prisma.ProductoSelect;

export type ProductoExportFila = Prisma.ProductoGetPayload<{ select: typeof seleccionProductoExport }>;

const seleccionClienteExport = {
  id: true,
  tipo: true,
  nombre: true,
  telefono: true,
  correo: true,
  tipo_documento: true,
  numero_documento: true,
  complemento: true,
  razon_social: true,
  limite_credito: true,
  notas: true,
  estado: true,
  creado_en: true,
  cuentas: {
    where: { estado: { in: ['COBRADA', 'CREDITO'] } },
    select: { id: true, cerrada_en: true, abierta_en: true, saldo: true, estado: true },
  },
} satisfies Prisma.ClienteSelect;

export type ClienteExportFila = Prisma.ClienteGetPayload<{ select: typeof seleccionClienteExport }>;

const seleccionBitacoraExport = {
  id: true,
  fecha: true,
  modulo: true,
  accion: true,
  entidad: true,
  descripcion: true,
  datos_antes: true,
  datos_despues: true,
  sucursal: { select: { nombre: true } },
  usuario: { select: { persona: { select: { nombres: true, apellidos: true } } } },
} satisfies Prisma.BitacoraSelect;

export type BitacoraExportFila = Prisma.BitacoraGetPayload<{ select: typeof seleccionBitacoraExport }>;

export interface FiltrosBitacoraExport {
  organizacionId: string;
  soloSucursalId: string | null;
  usuarioId?: string;
  accion?: string;
  entidad?: string;
  fechaDesde?: Date;
  fechaHastaExclusiva?: Date;
}

/** Consultas de solo lectura para exportar a Excel (por lotes cuando aplica). */
@Injectable()
export class ExportarModel {
  constructor(private readonly db: PrismaService) {}

  async *iterarProductos(sucursalId: string, f: ExportarProductos): AsyncGenerator<ProductoExportFila[]> {
    let omitir = 0;
    for (;;) {
      const lote = await this.db.producto.findMany({
        where: whereProductosExport(sucursalId, f),
        select: seleccionProductoExport,
        orderBy: [{ categoria: { orden: 'asc' } }, { nombre: 'asc' }],
        skip: omitir,
        take: LOTE,
      });
      if (!lote.length) return;
      yield lote;
      omitir += lote.length;
      if (lote.length < LOTE) return;
    }
  }

  listarClientes(sucursalId: string, buscar?: string): Promise<ClienteExportFila[]> {
    const contiene = buscar ? { contains: buscar, mode: 'insensitive' as const } : null;
    return this.db.cliente.findMany({
      where: {
        sucursal_id: sucursalId,
        estado: 'ACTIVO',
        eliminado_en: null,
        ...(contiene
          ? {
              OR: [
                { nombre: contiene },
                { telefono: contiene },
                { numero_documento: contiene },
                { razon_social: contiene },
              ],
            }
          : {}),
      },
      select: seleccionClienteExport,
      orderBy: { nombre: 'asc' },
      take: 5000,
    });
  }

  async contarBitacora(f: FiltrosBitacoraExport): Promise<number> {
    return this.db.bitacora.count({ where: whereBitacora(f) });
  }

  listarBitacora(f: FiltrosBitacoraExport, limite: number): Promise<BitacoraExportFila[]> {
    return this.db.bitacora.findMany({
      where: whereBitacora(f),
      select: seleccionBitacoraExport,
      orderBy: { fecha: 'desc' },
      take: limite,
    });
  }

  nombreOrganizacion(id: string): Promise<string | null> {
    return this.db.organizacion
      .findFirst({ where: { id }, select: { nombre_comercial: true } })
      .then((o) => o?.nombre_comercial ?? null);
  }

  nombreSucursal(organizacionId: string, sucursalId: string) {
    return this.db.sucursal.findFirst({
      where: { id: sucursalId, organizacion_id: organizacionId },
      select: { nombre: true, codigo: true, zona_horaria: true },
    });
  }

  productoResumen(sucursalId: string, productoId: string) {
    return this.db.producto.findFirst({
      where: { id: productoId, sucursal_id: sucursalId, eliminado_en: null },
      select: { codigo: true, nombre: true },
    });
  }

  listarKardex(sucursalId: string, productoId: string, limite: number) {
    return this.db.movimientoInventario.findMany({
      where: { sucursal_id: sucursalId, producto_id: productoId },
      select: {
        fecha: true,
        tipo: true,
        cantidad: true,
        costo_unitario: true,
        saldo_resultante: true,
        motivo: true,
      },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: limite,
    });
  }

  async idsSucursalesOrganizacion(organizacionId: string): Promise<string[]> {
    const filas = await this.db.sucursal.findMany({
      where: { organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      select: { id: true },
    });
    return filas.map((f) => f.id);
  }

  sucursalOrganizacion(organizacionId: string, sucursalId: string) {
    return this.db.sucursal.findFirst({
      where: { id: sucursalId, organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      select: { id: true, nombre: true },
    });
  }

  listarMermas(f: {
    sucursalIds: string[];
    desde?: Date;
    hastaExclusiva?: Date;
    desdeJornada?: Date;
    hastaJornada?: Date;
    turnoId?: string;
    clase?: ClaseMerma;
  }) {
    const porJornadaYFecha =
      f.desdeJornada && f.hastaJornada && f.desde && f.hastaExclusiva
        ? {
            OR: [
              {
                turno: {
                  jornada: {
                    sucursal_id: { in: f.sucursalIds },
                    fecha_operativa: { gte: f.desdeJornada, lte: f.hastaJornada },
                  },
                },
              },
              {
                turno_id: null,
                fecha: { gte: f.desde, lt: f.hastaExclusiva },
              },
            ],
          }
        : f.desde || f.hastaExclusiva
          ? {
              fecha: {
                ...(f.desde ? { gte: f.desde } : {}),
                ...(f.hastaExclusiva ? { lt: f.hastaExclusiva } : {}),
              },
            }
          : {};

    return this.db.movimientoInventario.findMany({
      where: {
        sucursal_id: { in: f.sucursalIds },
        tipo: { in: ['MERMA', 'CONSUMO_INTERNO'] },
        cantidad: { lt: 0 },
        ...(f.turnoId ? { turno_id: f.turnoId } : {}),
        ...(f.clase ? { clase_ajuste: f.clase } : {}),
        ...porJornadaYFecha,
      },
      select: {
        id: true,
        fecha: true,
        tipo: true,
        clase_ajuste: true,
        cantidad: true,
        costo_unitario: true,
        motivo: true,
        sucursal: { select: { nombre: true } },
        producto: {
          select: {
            codigo: true,
            nombre: true,
            unidad_medida: { select: { abreviatura: true } },
          },
        },
        usuario: { select: { persona: { select: { nombres: true, apellidos: true } } } },
        turno: { select: { numero: true } },
      },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: 5000,
    });
  }
}

function whereProductosExport(sucursalId: string, f: ExportarProductos): Prisma.ProductoWhereInput {
  const estado = f.estado && f.estado !== 'TODOS' ? f.estado : undefined;
  return {
    sucursal_id: sucursalId,
    eliminado_en: null,
    ...(estado ? { estado } : {}),
    ...(f.categoria ? { categoria_id: f.categoria } : {}),
    ...(f.soloBajos ? { controla_stock: true } : {}),
    ...(f.buscar
      ? {
          OR: [
            { nombre: { contains: f.buscar, mode: 'insensitive' } },
            { codigo: { contains: f.buscar, mode: 'insensitive' } },
            { codigo_barras: { equals: f.buscar, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

function whereBitacora(f: FiltrosBitacoraExport): Prisma.BitacoraWhereInput {
  return {
    organizacion_id: f.organizacionId,
    ...(f.soloSucursalId ? { sucursal_id: f.soloSucursalId } : {}),
    ...(f.usuarioId ? { usuario_id: f.usuarioId } : {}),
    ...(f.accion ? { accion: f.accion } : {}),
    ...(f.entidad ? { entidad: f.entidad } : {}),
    ...(f.fechaDesde || f.fechaHastaExclusiva
      ? {
          fecha: {
            ...(f.fechaDesde ? { gte: f.fechaDesde } : {}),
            ...(f.fechaHastaExclusiva ? { lt: f.fechaHastaExclusiva } : {}),
          },
        }
      : {}),
  };
}