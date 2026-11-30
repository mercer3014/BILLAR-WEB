import { Injectable } from '@nestjs/common';
import type { BuscarFichas } from '@taco/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionProducto = {
  id: true,
  codigo: true,
  nombre: true,
  precio_venta: true,
  controla_stock: true,
  stock_actual: true,
  categoria: { select: { id: true, nombre: true } },
  imagen: { select: { id: true, ruta: true } },
} satisfies Prisma.ProductoSelect;

const seleccionFicha = {
  id: true,
  codigo: true,
  codigo_barras: true,
  nombre: true,
  descripcion: true,
  tipo: true,
  precio_venta: true,
  costo_promedio: true,
  controla_stock: true,
  va_a_barra: true,
  stock_actual: true,
  stock_minimo: true,
  estado: true,
  version: true,
  imagen_id: true,
  categoria: { select: { id: true, nombre: true } },
  unidad_medida: { select: { id: true, codigo: true, nombre: true, abreviatura: true } },
  imagen: { select: { id: true, ruta: true } },
  componentes: {
    select: {
      cantidad: true,
      componente: { select: { id: true, codigo: true, nombre: true } },
    },
    orderBy: { componente: { nombre: 'asc' } },
  },
  presentaciones: {
    where: { estado: 'ACTIVO' },
    select: { id: true, nombre: true, factor: true, codigo_barras: true },
    orderBy: { nombre: 'asc' },
  },
} satisfies Prisma.ProductoSelect;

export type ProductoFila = Prisma.ProductoGetPayload<{ select: typeof seleccionProducto }>;
export type FichaFila = Prisma.ProductoGetPayload<{ select: typeof seleccionFicha }>;

export interface FiltroProductos {
  buscar?: string | undefined;
  categoriaId?: string | undefined;
}

export type TipoProductoDb = 'SIMPLE' | 'COMBO' | 'PREPARADO' | 'SERVICIO';

export interface DatosProducto {
  codigo: string;
  codigo_barras: string | null;
  nombre: string;
  descripcion: string | null;
  categoria_id: string;
  unidad_medida_id: string;
  imagen_id: string | null;
  tipo: TipoProductoDb;
  precio_venta: Prisma.Decimal;
  costo_promedio: Prisma.Decimal;
  controla_stock: boolean;
  va_a_barra: boolean;
  stock_minimo: Prisma.Decimal;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface CategoriaFila {
  id: string;
  nombre: string;
  orden: number;
  estado: 'ACTIVO' | 'INACTIVO';
}

/** Lecturas y escrituras del catálogo, atadas a la sucursal de la transacción. */
export interface OperacionesCatalogo {
  bloquearCodigo(codigo: string): Promise<void>;
  codigoOcupado(codigo: string, exceptoId?: string): Promise<boolean>;
  codigoBarrasOcupado(codigo: string, exceptoId?: string): Promise<boolean>;
  buscarCategoria(id: string): Promise<CategoriaFila | null>;
  buscarUnidad(id: string): Promise<{ id: string } | null>;
  archivoDeOrganizacion(organizacionId: string, archivoId: string): Promise<boolean>;
  idsDeProductos(ids: string[]): Promise<string[]>;
  aristasReceta(): Promise<{ padre: string; hijo: string }[]>;
  crearProducto(datos: DatosProducto): Promise<{ id: string }>;
  bloquearProducto(id: string): Promise<{
    id: string;
    nombre: string;
    version: number;
    stock_actual: Prisma.Decimal;
    costo_promedio: Prisma.Decimal;
    imagen_id: string | null;
  } | null>;
  actualizarProducto(id: string, version: number, datos: DatosProducto): Promise<boolean>;
  reemplazarComponentes(productoId: string, filas: { productoId: string; cantidad: Prisma.Decimal }[]): Promise<void>;
  reemplazarPresentaciones(
    productoId: string,
    filas: { nombre: string; factor: Prisma.Decimal; codigoBarras: string | null }[],
  ): Promise<void>;
  leerFicha(id: string): Promise<FichaFila | null>;
  usadoComoComponente(productoId: string): Promise<boolean>;
  marcarEliminado(id: string, version: number, fecha: Date): Promise<boolean>;
  bloquearNombreCategoria(nombre: string): Promise<void>;
  nombreCategoriaOcupado(nombre: string, exceptoId?: string): Promise<boolean>;
  siguienteOrdenCategoria(): Promise<number>;
  crearCategoria(datos: { nombre: string; orden: number }): Promise<{ id: string }>;
  actualizarCategoria(id: string, datos: { nombre: string; orden: number }): Promise<boolean>;
  categoriaConProductos(id: string): Promise<boolean>;
  eliminarCategoria(id: string, fecha: Date): Promise<boolean>;
  marcarVaABarraCategoria(categoriaId: string, vaABarra: boolean): Promise<number>;
}

/**
 * CAPA MODEL: catálogo de la sucursal. Sin reglas de negocio.
 * Toda consulta filtra por `sucursalId`.
 */
@Injectable()
export class ProductosModel {
  constructor(private readonly db: PrismaService) {}

  listarActivos(sucursalId: string, { buscar, categoriaId }: FiltroProductos): Promise<ProductoFila[]> {
    return this.db.producto.findMany({
      where: whereCatalogo(sucursalId, { buscar, categoriaId, soloActivos: true }),
      select: seleccionProducto,
      orderBy: [{ categoria: { orden: 'asc' } }, { nombre: 'asc' }],
      take: 500,
    });
  }

  listarFichas(sucursalId: string, filtro: BuscarFichas): Promise<FichaFila[]> {
    return this.db.producto.findMany({
      where: whereCatalogo(sucursalId, {
        buscar: filtro.buscar,
        categoriaId: filtro.categoria,
        estado: filtro.estado,
      }),
      select: seleccionFicha,
      orderBy: [{ categoria: { orden: 'asc' } }, { nombre: 'asc' }],
      take: 500,
    });
  }

  async listarKardex(sucursalId: string, productoId: string, limite: number) {
    const existe = await this.db.producto.findFirst({
      where: { id: productoId, sucursal_id: sucursalId, eliminado_en: null },
      select: { id: true },
    });
    if (!existe) return null;
    return this.db.movimientoInventario.findMany({
      where: { sucursal_id: sucursalId, producto_id: productoId },
      select: {
        id: true,
        fecha: true,
        tipo: true,
        clase_ajuste: true,
        cantidad: true,
        costo_unitario: true,
        saldo_resultante: true,
        motivo: true,
      },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: limite,
    });
  }

  /** Stock en el mínimo o por debajo. La comparación es entre columnas, por eso va en SQL. */
  async listarAlertas(sucursalId: string): Promise<
    { id: string; codigo: string; nombre: string; stock_actual: unknown; stock_minimo: unknown; categoria: string }[]
  > {
    return this.db.$queryRaw`
      SELECT p.id, p.codigo, p.nombre, p.stock_actual, p.stock_minimo, c.nombre AS categoria
      FROM producto p
      INNER JOIN categoria_producto c ON c.id = p.categoria_id
      WHERE p.sucursal_id = ${sucursalId}::uuid
        AND p.controla_stock = true
        AND p.eliminado_en IS NULL
        AND p.estado = 'ACTIVO'
        AND p.stock_actual <= p.stock_minimo
      ORDER BY p.nombre ASC
      LIMIT 200
    `;
  }

  listarCategorias(sucursalId: string): Promise<CategoriaFila[]> {
    return this.db.categoriaProducto.findMany({
      where: { sucursal_id: sucursalId, eliminado_en: null },
      select: { id: true, nombre: true, orden: true, estado: true },
      orderBy: [{ orden: 'asc' }, { nombre: 'asc' }],
    });
  }

  listarUnidades(): Promise<{ id: string; codigo: string; nombre: string; abreviatura: string }[]> {
    return this.db.unidadMedida.findMany({
      select: { id: true, codigo: true, nombre: true, abreviatura: true },
      orderBy: { nombre: 'asc' },
    });
  }

  transaccion<T>(sucursalId: string, fn: (op: OperacionesCatalogo) => Promise<T>): Promise<T> {
    return this.db.$transaction((tx) => fn(operaciones(tx, sucursalId)), { timeout: 15_000 });
  }
}

function whereCatalogo(
  sucursalId: string,
  filtro: { buscar?: string | undefined; categoriaId?: string | undefined; soloActivos?: boolean; estado?: BuscarFichas['estado'] },
): Prisma.ProductoWhereInput {
  const estado =
    filtro.soloActivos ? 'ACTIVO' : filtro.estado && filtro.estado !== 'TODOS' ? filtro.estado : undefined;
  return {
    sucursal_id: sucursalId,
    eliminado_en: null,
    ...(estado ? { estado } : {}),
    ...(filtro.soloActivos ? { categoria: { estado: 'ACTIVO', eliminado_en: null } } : {}),
    ...(filtro.categoriaId ? { categoria_id: filtro.categoriaId } : {}),
    ...(filtro.buscar
      ? {
          OR: [
            { nombre: { contains: filtro.buscar, mode: 'insensitive' as const } },
            { codigo: { contains: filtro.buscar, mode: 'insensitive' as const } },
            { codigo_barras: { equals: filtro.buscar, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };
}

function operaciones(tx: Prisma.TransactionClient, sucursalId: string): OperacionesCatalogo {
  const excepto = (id?: string) => (id ? { NOT: { id } } : {});

  return {
    async bloquearCodigo(codigo) {
      await tx.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtext(${sucursalId}), hashtext(${`prod:${codigo}`}))::text
      `;
    },

    async codigoOcupado(codigo, exceptoId) {
      const n = await tx.producto.count({
        where: { sucursal_id: sucursalId, codigo, eliminado_en: null, ...excepto(exceptoId) },
      });
      return n > 0;
    },

    async codigoBarrasOcupado(codigo, exceptoId) {
      const n = await tx.producto.count({
        where: { sucursal_id: sucursalId, codigo_barras: codigo, eliminado_en: null, ...excepto(exceptoId) },
      });
      return n > 0;
    },

    buscarCategoria(id) {
      return tx.categoriaProducto.findFirst({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        select: { id: true, nombre: true, orden: true, estado: true },
      });
    },

    buscarUnidad(id) {
      return tx.unidadMedida.findFirst({ where: { id }, select: { id: true } });
    },

    async archivoDeOrganizacion(organizacionId, archivoId) {
      const n = await tx.archivo.count({ where: { id: archivoId, organizacion_id: organizacionId } });
      return n > 0;
    },

    async idsDeProductos(ids) {
      const filas = await tx.producto.findMany({
        where: { sucursal_id: sucursalId, eliminado_en: null, id: { in: ids } },
        select: { id: true },
      });
      return filas.map((f) => f.id);
    },

    async aristasReceta() {
      const filas = await tx.componenteProducto.findMany({
        where: { producto: { sucursal_id: sucursalId } },
        select: { producto_id: true, componente_id: true },
      });
      return filas.map((f) => ({ padre: f.producto_id, hijo: f.componente_id }));
    },

    crearProducto(datos) {
      return tx.producto.create({
        data: { ...datos, sucursal_id: sucursalId, stock_actual: 0 },
        select: { id: true },
      });
    },

    async bloquearProducto(id) {
      await tx.$queryRaw`
        SELECT id FROM producto WHERE id = ${id}::uuid AND sucursal_id = ${sucursalId}::uuid FOR UPDATE
      `;
      return tx.producto.findFirst({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        select: { id: true, nombre: true, version: true, stock_actual: true, costo_promedio: true, imagen_id: true },
      });
    },

    async actualizarProducto(id, version, datos) {
      const r = await tx.producto.updateMany({
        where: { id, sucursal_id: sucursalId, version, eliminado_en: null },
        data: { ...datos, version: { increment: 1 } },
      });
      return r.count > 0;
    },

    async reemplazarComponentes(productoId, filas) {
      await tx.componenteProducto.deleteMany({ where: { producto_id: productoId } });
      if (filas.length === 0) return;
      await tx.componenteProducto.createMany({
        data: filas.map((f) => ({ producto_id: productoId, componente_id: f.productoId, cantidad: f.cantidad })),
      });
    },

    async reemplazarPresentaciones(productoId, filas) {
      const actuales = await tx.presentacion.findMany({ where: { producto_id: productoId } });
      const nombres = new Set(filas.map((f) => f.nombre));
      for (const actual of actuales) {
        if (!nombres.has(actual.nombre)) {
          await tx.presentacion.update({ where: { id: actual.id }, data: { estado: 'INACTIVO' } });
        }
      }
      for (const fila of filas) {
        const actual = actuales.find((a) => a.nombre === fila.nombre);
        if (actual) {
          await tx.presentacion.update({
            where: { id: actual.id },
            data: { factor: fila.factor, codigo_barras: fila.codigoBarras, estado: 'ACTIVO' },
          });
        } else {
          await tx.presentacion.create({
            data: {
              producto_id: productoId,
              nombre: fila.nombre,
              factor: fila.factor,
              codigo_barras: fila.codigoBarras,
            },
          });
        }
      }
    },

    leerFicha(id) {
      return tx.producto.findFirst({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        select: seleccionFicha,
      });
    },

    async usadoComoComponente(productoId) {
      const n = await tx.componenteProducto.count({
        where: { componente_id: productoId, producto: { sucursal_id: sucursalId, eliminado_en: null } },
      });
      return n > 0;
    },

    async marcarEliminado(id, version, fecha) {
      const r = await tx.producto.updateMany({
        where: { id, sucursal_id: sucursalId, version, eliminado_en: null },
        data: { estado: 'INACTIVO', eliminado_en: fecha, version: { increment: 1 } },
      });
      return r.count > 0;
    },

    async bloquearNombreCategoria(nombre) {
      await tx.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtext(${sucursalId}), hashtext(${`cat:${nombre.toLocaleLowerCase('es')}`}))::text
      `;
    },

    async nombreCategoriaOcupado(nombre, exceptoId) {
      const n = await tx.categoriaProducto.count({
        where: {
          sucursal_id: sucursalId,
          eliminado_en: null,
          nombre: { equals: nombre, mode: 'insensitive' },
          ...excepto(exceptoId),
        },
      });
      return n > 0;
    },

    async siguienteOrdenCategoria() {
      const max = await tx.categoriaProducto.aggregate({
        where: { sucursal_id: sucursalId, eliminado_en: null },
        _max: { orden: true },
      });
      return (max._max.orden ?? -1) + 1;
    },

    crearCategoria(datos) {
      return tx.categoriaProducto.create({
        data: { sucursal_id: sucursalId, nombre: datos.nombre, orden: datos.orden },
        select: { id: true },
      });
    },

    async actualizarCategoria(id, datos) {
      const r = await tx.categoriaProducto.updateMany({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        data: datos,
      });
      return r.count > 0;
    },

    async categoriaConProductos(id) {
      const n = await tx.producto.count({
        where: { sucursal_id: sucursalId, categoria_id: id, eliminado_en: null },
      });
      return n > 0;
    },

    async eliminarCategoria(id, fecha) {
      const r = await tx.categoriaProducto.updateMany({
        where: { id, sucursal_id: sucursalId, eliminado_en: null },
        data: { estado: 'INACTIVO', eliminado_en: fecha },
      });
      return r.count > 0;
    },

    async marcarVaABarraCategoria(categoriaId, vaABarra) {
      const r = await tx.producto.updateMany({
        where: { sucursal_id: sucursalId, categoria_id: categoriaId, eliminado_en: null },
        data: { va_a_barra: vaABarra },
      });
      return r.count;
    },
  };
}
