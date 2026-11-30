import { HttpStatus, Injectable } from '@nestjs/common';
import {
  CLASES_MERMA,
  ETIQUETA_CLASE_MERMA,
  recetaTieneCiclo,
  type ActualizarProducto,
  type AlertaStock,
  type BuscarFichas,
  type BuscarProductos,
  type CategoriaProductoApi,
  type ClaseMerma,
  type CrearProducto,
  type FichaProducto,
  type GuardarCategoria,
  type MarcarCategoriaBarra,
  type LineaKardex,
  type ProductoCatalogo,
  type UnidadMedidaApi,
} from '@taco/shared';
import { ConflictoVersion, ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ProductosModel,
  type CategoriaFila,
  type DatosProducto,
  type FichaFila,
  type OperacionesCatalogo,
} from '../models/productos.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { urlImagenProducto } from '../utils/url-archivo.js';
import { BitacoraService } from './bitacora.service.js';

/** CAPA SERVICE: catálogo de la sucursal. El costo con stock solo lo mueven las compras. */
@Injectable()
export class ProductosService {
  constructor(
    private readonly productos: ProductosModel,
    private readonly bitacora: BitacoraService,
  ) {}

  async listar(ctx: ContextoSolicitud, filtro: BuscarProductos): Promise<ProductoCatalogo[]> {
    const filas = await this.productos.listarActivos(ctx.sucursalId, {
      buscar: filtro.buscar,
      categoriaId: filtro.categoria,
    });
    return filas.map((p) => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      precio: Number(p.precio_venta),
      controlaStock: p.controla_stock,
      stock: p.controla_stock ? Number(p.stock_actual) : null,
      categoria: p.categoria,
      imagen: p.imagen?.ruta ?? null,
      imagenUrl: urlImagenProducto(p.imagen),
    }));
  }

  async listarFichas(ctx: ContextoSolicitud, filtro: BuscarFichas): Promise<FichaProducto[]> {
    const filas = await this.productos.listarFichas(ctx.sucursalId, filtro);
    return filas.map(aFicha);
  }

  async listarCategorias(ctx: ContextoSolicitud): Promise<CategoriaProductoApi[]> {
    const filas = await this.productos.listarCategorias(ctx.sucursalId);
    return filas.map(aCategoria);
  }

  listarUnidades(): Promise<UnidadMedidaApi[]> {
    return this.productos.listarUnidades();
  }

  async listarAlertas(ctx: ContextoSolicitud): Promise<AlertaStock[]> {
    const filas = await this.productos.listarAlertas(ctx.sucursalId);
    return filas.map((f) => ({
      id: f.id,
      codigo: f.codigo,
      nombre: f.nombre,
      stock: Number(f.stock_actual),
      stockMinimo: Number(f.stock_minimo),
      categoria: f.categoria,
    }));
  }

  async kardex(ctx: ContextoSolicitud, productoId: string, limite = 100): Promise<LineaKardex[]> {
    const filas = await this.productos.listarKardex(ctx.sucursalId, productoId, limite);
    if (!filas) throw new NoEncontrado('El producto');
    return filas.map((f) => ({
      id: f.id,
      fecha: f.fecha.toISOString(),
      tipo: f.tipo,
      cantidad: Number(f.cantidad),
      costoUnitario: Number(f.costo_unitario),
      saldoResultante: Number(f.saldo_resultante),
      motivo: motivoKardex(f.clase_ajuste, f.motivo),
    }));
  }

  async crear(ctx: ContextoSolicitud, d: CrearProducto): Promise<FichaProducto> {
    const ficha = await this.productos.transaccion(ctx.sucursalId, async (op) => {
      const datos = await this.datosDe(op, ctx, d, null);
      await op.bloquearCodigo(datos.codigo);
      if (await op.codigoOcupado(datos.codigo)) codigoDuplicado();
      if (datos.codigo_barras && (await op.codigoBarrasOcupado(datos.codigo_barras))) barrasDuplicadas();
      const creado = await op.crearProducto({ ...datos, estado: 'ACTIVO' });
      await this.guardarReceta(op, creado.id, d);
      const fila = await op.leerFicha(creado.id);
      if (!fila) throw new NoEncontrado('El producto');
      return aFicha(fila);
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'crear_producto',
      entidad: 'producto',
      entidad_id: ficha.id,
      descripcion: `${ficha.codigo} ${ficha.nombre}`.slice(0, 500),
      datos_despues: { codigo: ficha.codigo, nombre: ficha.nombre, precio: ficha.precio, tipo: ficha.tipo },
    });
    return ficha;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: ActualizarProducto): Promise<FichaProducto> {
    const resultado = await this.productos.transaccion(ctx.sucursalId, async (op) => {
      const actual = await op.bloquearProducto(id);
      if (!actual) throw new NoEncontrado('El producto');
      if (actual.version !== d.version) throw new ConflictoVersion();
      const datos = await this.datosDe(op, ctx, d, id);
      if (d.costo !== undefined) {
        const nuevo = new Prisma.Decimal(d.costo);
        if (actual.stock_actual.gt(0) && !actual.costo_promedio.equals(nuevo)) {
          throw new ErrorNegocio(
            'COSTO_CON_STOCK',
            'Con stock, el costo promedio solo cambia al registrar una compra.',
            HttpStatus.CONFLICT,
          );
        }
        datos.costo_promedio = nuevo;
      } else {
        datos.costo_promedio = actual.costo_promedio;
      }
      if (d.imagenId === undefined) datos.imagen_id = actual.imagen_id;
      await op.bloquearCodigo(datos.codigo);
      if (await op.codigoOcupado(datos.codigo, id)) codigoDuplicado();
      if (datos.codigo_barras && (await op.codigoBarrasOcupado(datos.codigo_barras, id))) barrasDuplicadas();
      const ok = await op.actualizarProducto(id, d.version, { ...datos, estado: d.estado });
      if (!ok) throw new ConflictoVersion();
      await this.guardarReceta(op, id, d);
      const fila = await op.leerFicha(id);
      if (!fila) throw new NoEncontrado('El producto');
      return { antes: { version: actual.version, costo: actual.costo_promedio.toFixed(4) }, ficha: aFicha(fila) };
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'editar_producto',
      entidad: 'producto',
      entidad_id: id,
      descripcion: `${resultado.ficha.codigo} ${resultado.ficha.nombre}`.slice(0, 500),
      datos_antes: resultado.antes,
      datos_despues: { version: resultado.ficha.version, precio: resultado.ficha.precio, estado: resultado.ficha.estado },
    });
    return resultado.ficha;
  }

  async eliminar(ctx: ContextoSolicitud, id: string, version: number): Promise<{ id: string }> {
    const nombre = await this.productos.transaccion(ctx.sucursalId, async (op) => {
      const actual = await op.bloquearProducto(id);
      if (!actual) throw new NoEncontrado('El producto');
      if (actual.version !== version) throw new ConflictoVersion();
      if (await op.usadoComoComponente(id)) {
        throw new ErrorNegocio(
          'PRODUCTO_EN_USO',
          'Este producto forma parte de un combo o preparado. Quítalo de ahí antes de eliminarlo.',
          HttpStatus.CONFLICT,
        );
      }
      const ok = await op.marcarEliminado(id, version, new Date());
      if (!ok) throw new ConflictoVersion();
      return actual.nombre;
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'eliminar_producto',
      entidad: 'producto',
      entidad_id: id,
      descripcion: `Producto eliminado: ${nombre}`.slice(0, 500),
      datos_despues: { eliminado: true },
    });
    return { id };
  }

  async crearCategoria(ctx: ContextoSolicitud, d: GuardarCategoria): Promise<CategoriaProductoApi> {
    const categoria = await this.productos.transaccion(ctx.sucursalId, async (op) => {
      await op.bloquearNombreCategoria(d.nombre);
      if (await op.nombreCategoriaOcupado(d.nombre)) nombreCategoriaDuplicado();
      const orden = d.orden ?? (await op.siguienteOrdenCategoria());
      const creada = await op.crearCategoria({ nombre: d.nombre, orden });
      return { id: creada.id, nombre: d.nombre, orden, estado: 'ACTIVO' as const };
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'crear_categoria',
      entidad: 'categoria_producto',
      entidad_id: categoria.id,
      descripcion: categoria.nombre,
    });
    return categoria;
  }

  async marcarCategoriaVaABarra(ctx: ContextoSolicitud, id: string, d: MarcarCategoriaBarra): Promise<{ actualizados: number }> {
    const n = await this.productos.transaccion(ctx.sucursalId, async (op) => {
      const cat = await op.buscarCategoria(id);
      if (!cat) throw new NoEncontrado('La categoría');
      return op.marcarVaABarraCategoria(id, d.vaABarra);
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: d.vaABarra ? 'categoria_va_barra' : 'categoria_sin_barra',
      entidad: 'categoria_producto',
      entidad_id: id,
      descripcion: `${n} producto(s)`,
    });
    return { actualizados: n };
  }

  async actualizarCategoria(ctx: ContextoSolicitud, id: string, d: GuardarCategoria): Promise<CategoriaProductoApi> {
    const categoria = await this.productos.transaccion(ctx.sucursalId, async (op) => {
      const actual = await op.buscarCategoria(id);
      if (!actual) throw new NoEncontrado('La categoría');
      await op.bloquearNombreCategoria(d.nombre);
      if (await op.nombreCategoriaOcupado(d.nombre, id)) nombreCategoriaDuplicado();
      const orden = d.orden ?? actual.orden;
      const ok = await op.actualizarCategoria(id, { nombre: d.nombre, orden });
      if (!ok) throw new NoEncontrado('La categoría');
      return { id, nombre: d.nombre, orden, estado: actual.estado };
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'editar_categoria',
      entidad: 'categoria_producto',
      entidad_id: id,
      descripcion: categoria.nombre,
    });
    return categoria;
  }

  async eliminarCategoria(ctx: ContextoSolicitud, id: string): Promise<{ id: string }> {
    await this.productos.transaccion(ctx.sucursalId, async (op) => {
      const actual = await op.buscarCategoria(id);
      if (!actual) throw new NoEncontrado('La categoría');
      if (await op.categoriaConProductos(id)) {
        throw new ErrorNegocio(
          'CATEGORIA_CON_PRODUCTOS',
          'La categoría todavía tiene productos. Muévelos o elimínalos antes.',
          HttpStatus.CONFLICT,
        );
      }
      const ok = await op.eliminarCategoria(id, new Date());
      if (!ok) throw new NoEncontrado('La categoría');
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'eliminar_categoria',
      entidad: 'categoria_producto',
      entidad_id: id,
      descripcion: 'Categoría eliminada',
    });
    return { id };
  }

  private async datosDe(
    op: OperacionesCatalogo,
    ctx: ContextoSolicitud,
    d: CrearProducto | ActualizarProducto,
    productoId: string | null,
  ): Promise<DatosProducto> {
    const categoria = await op.buscarCategoria(d.categoriaId);
    if (!categoria) throw new NoEncontrado('La categoría');
    const unidad = await op.buscarUnidad(d.unidadMedidaId);
    if (!unidad) throw new NoEncontrado('La unidad de medida');
    const imagenId = vacio(d.imagenId);
    if (imagenId && !(await op.archivoDeOrganizacion(ctx.organizacionId, imagenId))) {
      throw new NoEncontrado('La imagen');
    }
    const compuesto = d.tipo === 'COMBO' || d.tipo === 'PREPARADO';
    await this.validarReceta(op, productoId, d);
    const costo = 'costo' in d && d.costo !== undefined ? new Prisma.Decimal(d.costo) : new Prisma.Decimal(0);
    return {
      codigo: d.codigo,
      codigo_barras: vacio(d.codigoBarras),
      nombre: d.nombre,
      descripcion: vacio(d.descripcion),
      categoria_id: d.categoriaId,
      unidad_medida_id: d.unidadMedidaId,
      imagen_id: imagenId,
      tipo: d.tipo,
      precio_venta: new Prisma.Decimal(d.precio),
      costo_promedio: costo,
      controla_stock: compuesto ? false : d.controlaStock,
      va_a_barra: d.vaABarra ?? false,
      stock_minimo: new Prisma.Decimal(d.stockMinimo),
      estado: 'estado' in d ? d.estado : 'ACTIVO',
    };
  }

  private async validarReceta(
    op: OperacionesCatalogo,
    productoId: string | null,
    d: CrearProducto | ActualizarProducto,
  ): Promise<void> {
    const componentes = d.componentes ?? [];
    if (componentes.length === 0) return;
    const ids = componentes.map((c) => c.productoId);
    if (productoId && ids.includes(productoId)) {
      throw new ErrorNegocio('RECETA_CICLICA', 'Un producto no puede ser componente de sí mismo.', HttpStatus.CONFLICT);
    }
    const encontrados = await op.idsDeProductos(ids);
    if (encontrados.length !== new Set(ids).size) throw new NoEncontrado('Un componente');
    const aristas = await op.aristasReceta();
    const origen = productoId ?? 'nuevo';
    if (recetaTieneCiclo(origen, ids, aristas)) {
      throw new ErrorNegocio('RECETA_CICLICA', 'La receta se referencia a sí misma.', HttpStatus.CONFLICT);
    }
  }

  private async guardarReceta(op: OperacionesCatalogo, productoId: string, d: CrearProducto | ActualizarProducto): Promise<void> {
    const compuesto = d.tipo === 'COMBO' || d.tipo === 'PREPARADO';
    await op.reemplazarComponentes(
      productoId,
      compuesto ? (d.componentes ?? []).map((c) => ({ productoId: c.productoId, cantidad: new Prisma.Decimal(c.cantidad) })) : [],
    );
    if (d.presentaciones) {
      await op.reemplazarPresentaciones(
        productoId,
        d.presentaciones.map((p) => ({
          nombre: p.nombre,
          factor: new Prisma.Decimal(p.factor),
          codigoBarras: vacio(p.codigoBarras),
        })),
      );
    }
  }
}

function aFicha(p: FichaFila): FichaProducto {
  return {
    id: p.id,
    codigo: p.codigo,
    codigoBarras: p.codigo_barras,
    nombre: p.nombre,
    descripcion: p.descripcion,
    tipo: p.tipo,
    precio: Number(p.precio_venta),
    costo: Number(p.costo_promedio),
    controlaStock: p.controla_stock,
    vaABarra: p.va_a_barra,
    stock: Number(p.stock_actual),
    stockMinimo: Number(p.stock_minimo),
    categoria: p.categoria,
    unidad: p.unidad_medida,
    imagenId: p.imagen_id,
    imagen: p.imagen?.ruta ?? null,
    imagenUrl: urlImagenProducto(p.imagen),
    estado: p.estado,
    version: p.version,
    componentes: p.componentes.map((c) => ({
      productoId: c.componente.id,
      codigo: c.componente.codigo,
      nombre: c.componente.nombre,
      cantidad: Number(c.cantidad),
    })),
    presentaciones: p.presentaciones.map((pr) => ({
      id: pr.id,
      nombre: pr.nombre,
      factor: Number(pr.factor),
      codigoBarras: pr.codigo_barras,
    })),
  };
}

function aCategoria(c: CategoriaFila): CategoriaProductoApi {
  return { id: c.id, nombre: c.nombre, orden: c.orden, estado: c.estado };
}

function vacio(valor: string | null | undefined): string | null {
  if (valor == null) return null;
  const texto = valor.trim();
  return texto.length > 0 ? texto : null;
}

const CLASES_MERMA_SET = new Set<string>(CLASES_MERMA);

function motivoKardex(claseAjuste: string | null | undefined, motivo: string | null): string | null {
  if (!claseAjuste || !CLASES_MERMA_SET.has(claseAjuste)) return motivo;
  const etiqueta = ETIQUETA_CLASE_MERMA[claseAjuste as ClaseMerma];
  if (!motivo) return etiqueta;
  if (motivo.toLocaleLowerCase('es').startsWith(etiqueta.toLocaleLowerCase('es'))) return motivo;
  return `${etiqueta} · ${motivo}`;
}

function codigoDuplicado(): never {
  throw new ErrorNegocio('CODIGO_DUPLICADO', 'Ya existe un producto con ese código.', HttpStatus.CONFLICT);
}

function barrasDuplicadas(): never {
  throw new ErrorNegocio('CODIGO_DUPLICADO', 'Ya existe un producto con ese código de barras.', HttpStatus.CONFLICT);
}

function nombreCategoriaDuplicado(): never {
  throw new ErrorNegocio('NOMBRE_DUPLICADO', 'Ya existe una categoría con ese nombre.', HttpStatus.CONFLICT);
}
