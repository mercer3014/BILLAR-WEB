import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ETIQUETA_CLASE_MERMA,
  MAX_FILAS_BITACORA_EXPORTAR,
  componentesATexto,
  detalleBitacoraLegible,
  diaCalendarioEnZona,
  etiquetaTipoProducto,
  estadoStockProducto,
  instanteEnZona,
  margenProducto,
  nombreArchivoXlsx,
  normalizarClaseMerma,
  presentacionesATexto,
  tienePermiso,
  textoFechaHoraZona,
  type ExportarBitacora,
  type ExportarClientes,
  type ExportarKardex,
  type ExportarMermas,
  type ExportarProductos,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { ExportarModel, type BitacoraExportFila, type ClienteExportFila, type ProductoExportFila } from '../models/exportar.model.js';
import { ComprasModel } from '../models/compras.model.js';
import { ProveedoresModel } from '../models/proveedores.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { LibroExportacion } from './exportar-libro.service.js';
import { miniaturaDesdeRuta, rutaAbsolutaImagenProducto } from '../utils/miniatura-exportar.js';

const CAMPOS_SENSIBLES_CAJA = new Set([
  'monto',
  'esperado',
  'efectivo',
  'diferencia',
  'total',
  'saldo',
  'fondo',
  'esperadoEfectivo',
  'montoEsperado',
]);

export interface ArchivoExportado {
  buffer: Buffer;
  nombre: string;
  tipo: string;
}

@Injectable()
export class ExportarService {
  private readonly carpetaSubidas: string;

  constructor(
    private readonly datos: ExportarModel,
    private readonly comprasModel: ComprasModel,
    private readonly proveedoresModel: ProveedoresModel,
    private readonly config: ConfigService,
  ) {
    this.carpetaSubidas = this.config.getOrThrow<string>('DIRECTORIO_SUBIDAS');
  }

  async productos(ctx: ContextoSolicitud, f: ExportarProductos): Promise<ArchivoExportado> {
    const meta = await this.metaBase(ctx, 'Productos', this.lineasFiltroProductos(f));
    const encabezados = [
      'Foto',
      'Código',
      'Código barras',
      'Nombre',
      'Descripción',
      'Categoría',
      'Unidad',
      'Tipo',
      'Componentes',
      'Precio venta (Bs)',
      'Costo prom.',
      'Margen (Bs)',
      'Margen (%)',
      'Controla stock',
      'Stock',
      'Stock mín.',
      'Estado stock',
      'Stock valorizado (Bs)',
      'Estado',
      'Presentaciones compra',
      'Creado',
      'Actualizado',
    ];
    const libro = new LibroExportacion(meta, encabezados, [
      8, 12, 14, 22, 28, 14, 10, 12, 30, 14, 12, 12, 10, 12, 10, 10, 10, 14, 10, 28, 18, 18,
    ]);

    for await (const lote of this.datos.iterarProductos(ctx.sucursalId, f)) {
      for (const p of lote) {
        if (f.soloBajos && (!p.controla_stock || Number(p.stock_actual) > Number(p.stock_minimo))) continue;
        const fila = libro.filaSiguiente();
        await this.filaProducto(libro, fila, p);
      }
    }

    const { buffer, tipo } = await libro.finalizar();
    return { buffer, tipo, nombre: this.nombre(meta, 'productos') };
  }

  async clientes(ctx: ContextoSolicitud, f: ExportarClientes): Promise<ArchivoExportado> {
    const meta = await this.metaBase(ctx, 'Clientes', f.buscar ? [`Búsqueda: ${f.buscar}`] : []);
    const encabezados = [
      'Tipo',
      'Nombre',
      'Teléfono',
      'Correo',
      'Documento',
      'Razón social',
      'Límite crédito (Bs)',
      'Saldo fiado (Bs)',
      'Disponible (Bs)',
      'Cuentas / visitas',
      'Último consumo',
      'Notas',
      'Estado',
    ];
    const libro = new LibroExportacion(meta, encabezados);
    const filas = await this.datos.listarClientes(ctx.sucursalId, f.buscar);
    for (const c of filas) {
      const fila = libro.filaSiguiente();
      this.filaCliente(libro, fila, c);
    }
    const { buffer, tipo } = await libro.finalizar();
    return { buffer, tipo, nombre: this.nombre(meta, 'clientes') };
  }

  async bitacora(ctx: ContextoSolicitud, f: ExportarBitacora): Promise<ArchivoExportado> {
    const suc = await this.datos.nombreSucursal(ctx.organizacionId, ctx.sucursalId);
    if (!suc) throw new NoEncontrado('La sucursal');
    const filtros = this.filtrosBitacora(ctx, f, suc.zona_horaria);
    const total = await this.datos.contarBitacora(filtros);
    if (total > MAX_FILAS_BITACORA_EXPORTAR) {
      throw new ErrorNegocio(
        'BITACORA_DEMASIADO_GRANDE',
        'Hay más de 50 000 registros. Acota el rango de fechas u otros filtros.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const verEsperado = ctx.esPropietario || tienePermiso(ctx.permisos, 'caja.ver_esperado');
    const meta = await this.metaBase(ctx, 'Bitácora', this.lineasFiltroBitacora(f));
    const encabezados = ['Fecha', 'Hora', 'Usuario', 'Sucursal', 'Acción', 'Entidad', 'Detalle'];
    const libro = new LibroExportacion(meta, encabezados, [14, 10, 20, 16, 18, 16, 48]);
    const filas = await this.datos.listarBitacora(filtros, MAX_FILAS_BITACORA_EXPORTAR);
    for (const e of filas) {
      const fila = libro.filaSiguiente();
      this.filaBitacora(libro, fila, e, verEsperado, suc.zona_horaria);
    }
    const { buffer, tipo } = await libro.finalizar();
    return { buffer, tipo, nombre: this.nombre(meta, 'bitacora') };
  }

  async proveedores(ctx: ContextoSolicitud): Promise<ArchivoExportado> {
    const meta = await this.metaBase(ctx, 'Proveedores', []);
    const encabezados = [
      'Razón social',
      'NIT',
      'Contacto',
      'Teléfono',
      'Correo',
      'Dirección',
      'Días crédito',
      'Estado',
      'Productos vinculados',
    ];
    const libro = new LibroExportacion(meta, encabezados);
    const lista = await this.proveedoresModel.listar(ctx.sucursalId);
    for (const p of lista) {
      const fila = libro.filaSiguiente();
      libro.celdaTexto(fila, 1, p.razon_social);
      libro.celdaTexto(fila, 2, p.nit);
      libro.celdaTexto(fila, 3, p.contacto);
      libro.celdaTexto(fila, 4, p.telefono);
      libro.celdaTexto(fila, 5, p.correo);
      libro.celdaTexto(fila, 6, p.direccion);
      libro.celdaNumero(fila, 7, p.dias_credito, '0');
      libro.celdaTexto(fila, 8, p.estado);
      libro.celdaTexto(
        fila,
        9,
        p.productos.map((pr) => `${pr.producto.nombre}${pr.costo_referencial ? ` (${Number(pr.costo_referencial)})` : ''}`).join('; '),
      );
    }
    const { buffer, tipo } = await libro.finalizar();
    return { buffer, tipo, nombre: this.nombre(meta, 'proveedores') };
  }

  async compras(ctx: ContextoSolicitud): Promise<ArchivoExportado> {
    const meta = await this.metaBase(ctx, 'Compras', []);
    const encabezados = [
      'Nº compra',
      'Fecha',
      'Proveedor',
      'Documento',
      'Condición',
      'Estado compra',
      'Subtotal (Bs)',
      'Descuento (Bs)',
      'Total (Bs)',
      'Producto',
      'Cantidad',
      'Costo unit. (Bs)',
      'Subtotal ítem (Bs)',
    ];
    const libro = new LibroExportacion(meta, encabezados);
    const lista = await this.comprasModel.listar(ctx.sucursalId);
    for (const c of lista) {
      for (const item of c.items) {
        const fila = libro.filaSiguiente();
        libro.celdaNumero(fila, 1, c.numero, '0');
        libro.celdaFecha(fila, 2, c.fecha);
        libro.celdaTexto(fila, 3, c.proveedor.razon_social);
        libro.celdaTexto(fila, 4, c.numero_documento);
        libro.celdaTexto(fila, 5, c.condicion);
        libro.celdaTexto(fila, 6, c.estado);
        libro.celdaNumero(fila, 7, Number(c.subtotal));
        libro.celdaNumero(fila, 8, Number(c.descuento));
        libro.celdaNumero(fila, 9, Number(c.total));
        libro.celdaTexto(fila, 10, item.producto.nombre);
        libro.celdaNumero(fila, 11, Number(item.cantidad), '#,##0.###');
        libro.celdaNumero(fila, 12, Number(item.costo_unitario), '#,##0.0000');
        libro.celdaNumero(fila, 13, Number(item.subtotal));
      }
    }
    const { buffer, tipo } = await libro.finalizar();
    return { buffer, tipo, nombre: this.nombre(meta, 'compras') };
  }

  async kardex(ctx: ContextoSolicitud, f: ExportarKardex): Promise<ArchivoExportado> {
    const producto = await this.datos.productoResumen(ctx.sucursalId, f.productoId);
    if (!producto) throw new NoEncontrado('El producto');
    const limite = f.limite ?? 500;
    const meta = await this.metaBase(ctx, 'Kardex', [`Producto: ${producto.codigo} ${producto.nombre}`, `Límite: ${limite} movimientos`]);
    const encabezados = ['Fecha', 'Tipo', 'Cantidad', 'Costo unit. (Bs)', 'Saldo', 'Motivo'];
    const libro = new LibroExportacion(meta, encabezados);
    const movs = await this.datos.listarKardex(ctx.sucursalId, f.productoId, limite);
    for (const m of movs) {
      const fila = libro.filaSiguiente();
      libro.celdaFecha(fila, 1, m.fecha, true);
      libro.celdaTexto(fila, 2, m.tipo);
      libro.celdaNumero(fila, 3, Number(m.cantidad), '#,##0.###');
      libro.celdaNumero(fila, 4, Number(m.costo_unitario), '#,##0.0000');
      libro.celdaNumero(fila, 5, Number(m.saldo_resultante), '#,##0.###');
      libro.celdaTexto(fila, 6, m.motivo);
    }
    const { buffer, tipo } = await libro.finalizar();
    return { buffer, tipo, nombre: this.nombre(meta, `kardex-${producto.codigo}`) };
  }

  async mermas(ctx: ContextoSolicitud, f: ExportarMermas): Promise<ArchivoExportado> {
    const sucursalIds = await this.resolverSucursalesMermas(ctx, f.sucursalId);
    const lineasFiltro: string[] = [];
    if (f.desde) lineasFiltro.push(`Desde: ${f.desde}`);
    if (f.hasta) lineasFiltro.push(`Hasta: ${f.hasta}`);
    if (f.clase) lineasFiltro.push(`Clase: ${ETIQUETA_CLASE_MERMA[f.clase]}`);
    if (f.turnoId) lineasFiltro.push(`Turno id: ${f.turnoId}`);
    if (sucursalIds.length > 1) lineasFiltro.push(`Alcance: ${sucursalIds.length} sucursales`);

    const meta = await this.metaBase(ctx, 'Mermas', lineasFiltro);
    const desde = f.desde ? instanteEnZona(f.desde, 0, meta.zona) : undefined;
    const hastaExclusiva = f.hasta ? instanteEnZona(f.hasta, 24 * 60, meta.zona) : undefined;
    const desdeJornada = f.desde ? new Date(`${f.desde}T00:00:00.000Z`) : undefined;
    const hastaJornada = f.hasta ? new Date(`${f.hasta}T00:00:00.000Z`) : undefined;

    const filas = await this.datos.listarMermas({
      sucursalIds,
      desde,
      hastaExclusiva,
      desdeJornada,
      hastaJornada,
      turnoId: f.turnoId,
      clase: f.clase,
    });

    const encabezados = [
      'Fecha',
      'Hora',
      'Sucursal',
      'Código',
      'Producto',
      'Cantidad',
      'Unidad',
      'Clase',
      'Costo unit. (Bs)',
      'Costo total (Bs)',
      'Nota',
      'Registrado por',
      'Turno',
    ];
    const libro = new LibroExportacion(meta, encabezados, [
      12, 10, 18, 12, 24, 10, 8, 20, 14, 14, 28, 18, 10,
    ]);

    for (const m of filas) {
      const clase = normalizarClaseMerma(m.clase_ajuste, m.tipo, m.motivo);
      if (f.clase && clase !== f.clase) continue;
      const absCant = m.cantidad.abs();
      const costoTotal = absCant.mul(m.costo_unitario).toDecimalPlaces(2);
      const usuario = [m.usuario.persona.nombres, m.usuario.persona.apellidos].filter(Boolean).join(' ').trim();
      const fila = libro.filaSiguiente();
      libro.celdaFecha(fila, 1, m.fecha);
      libro.celdaTexto(fila, 2, horaEnZona(m.fecha, meta.zona));
      libro.celdaTexto(fila, 3, m.sucursal.nombre);
      libro.celdaTexto(fila, 4, m.producto.codigo);
      libro.celdaTexto(fila, 5, m.producto.nombre);
      libro.celdaNumero(fila, 6, Number(absCant), '#,##0.###');
      libro.celdaTexto(fila, 7, m.producto.unidad_medida.abreviatura);
      libro.celdaTexto(fila, 8, ETIQUETA_CLASE_MERMA[clase]);
      libro.celdaNumero(fila, 9, Number(m.costo_unitario), '#,##0.0000');
      libro.celdaNumero(fila, 10, Number(costoTotal));
      libro.celdaTexto(fila, 11, m.motivo);
      libro.celdaTexto(fila, 12, usuario || 'Usuario');
      libro.celdaNumero(fila, 13, m.turno?.numero ?? undefined, '0');
    }

    const { buffer, tipo } = await libro.finalizar();
    return { buffer, tipo, nombre: this.nombre(meta, 'mermas') };
  }

  private async resolverSucursalesMermas(ctx: ContextoSolicitud, sucursalId?: string): Promise<string[]> {
    const alcance = (ctx.permisos['reportes.ver'] ?? '').toUpperCase();
    const veTodas = ctx.esPropietario === true || alcance === 'TODAS';
    if (!veTodas) {
      if (sucursalId && sucursalId !== 'todas' && sucursalId !== ctx.sucursalId) {
        throw new ErrorNegocio('SUCURSAL_DENEGADA', 'Solo puedes exportar mermas de tu sucursal.', HttpStatus.FORBIDDEN);
      }
      return [ctx.sucursalId];
    }
    if (sucursalId === 'todas') {
      return this.datos.idsSucursalesOrganizacion(ctx.organizacionId);
    }
    if (sucursalId) {
      const suc = await this.datos.sucursalOrganizacion(ctx.organizacionId, sucursalId);
      if (!suc) throw new NoEncontrado('La sucursal');
      return [suc.id];
    }
    return [ctx.sucursalId];
  }

  private async filaProducto(libro: LibroExportacion, fila: number, p: ProductoExportFila): Promise<void> {
    if (p.imagen?.ruta) {
      const abs = rutaAbsolutaImagenProducto(p.imagen.ruta, this.carpetaSubidas);
      const png = await miniaturaDesdeRuta(abs);
      if (png) libro.agregarImagen(fila, 1, png);
    }
    const precio = Number(p.precio_venta);
    const costo = Number(p.costo_promedio);
    const stock = Number(p.stock_actual);
    const minimo = Number(p.stock_minimo);
    const margen = margenProducto(precio, costo);
    libro.celdaTexto(fila, 2, p.codigo);
    libro.celdaTexto(fila, 3, p.codigo_barras);
    libro.celdaTexto(fila, 4, p.nombre);
    libro.celdaTexto(fila, 5, p.descripcion);
    libro.celdaTexto(fila, 6, p.categoria.nombre);
    libro.celdaTexto(fila, 7, p.unidad_medida.abreviatura);
    libro.celdaTexto(fila, 8, etiquetaTipoProducto(p.tipo));
    libro.celdaTexto(
      fila,
      9,
      componentesATexto(
        p.componentes.map((c) => ({
          cantidad: Number(c.cantidad),
          codigo: c.componente.codigo,
          nombre: c.componente.nombre,
        })),
      ),
    );
    libro.celdaNumero(fila, 10, precio);
    libro.celdaNumero(fila, 11, costo, '#,##0.0000');
    libro.celdaNumero(fila, 12, margen.bs);
    libro.celdaNumero(fila, 13, margen.pct ?? undefined, '0.00"%"');
    libro.celdaTexto(fila, 14, p.controla_stock ? 'Sí' : 'No');
    libro.celdaNumero(fila, 15, p.controla_stock ? stock : undefined, '#,##0.###');
    libro.celdaNumero(fila, 16, p.controla_stock ? minimo : undefined, '#,##0.###');
    libro.celdaTexto(fila, 17, estadoStockProducto(p.controla_stock, stock, minimo));
    libro.celdaNumero(fila, 18, p.controla_stock ? stock * costo : undefined);
    libro.celdaTexto(fila, 19, p.estado);
    libro.celdaTexto(
      fila,
      20,
      presentacionesATexto(
        p.presentaciones.map((pr) => ({
          nombre: pr.nombre,
          factor: Number(pr.factor),
          codigoBarras: pr.codigo_barras,
        })),
      ),
    );
    libro.celdaFecha(fila, 21, p.creado_en, true);
    libro.celdaFecha(fila, 22, p.actualizado_en, true);
  }

  private filaCliente(libro: LibroExportacion, fila: number, c: ClienteExportFila): void {
    const saldo = c.cuentas
      .filter((cu) => cu.estado === 'CREDITO' && Number(cu.saldo) > 0)
      .reduce((s, cu) => s + Number(cu.saldo), 0);
    const visitas = c.cuentas.length;
    const fechas = c.cuentas
      .map((cu) => cu.cerrada_en ?? cu.abierta_en)
      .filter((d): d is Date => d != null);
    const ultimo = fechas.length ? new Date(Math.max(...fechas.map((d) => d.getTime()))) : null;
    const doc = c.numero_documento ? [c.numero_documento, c.complemento].filter(Boolean).join('-') : null;
    libro.celdaTexto(fila, 1, c.tipo);
    libro.celdaTexto(fila, 2, c.nombre);
    libro.celdaTexto(fila, 3, c.telefono);
    libro.celdaTexto(fila, 4, c.correo);
    libro.celdaTexto(fila, 5, doc);
    libro.celdaTexto(fila, 6, c.razon_social);
    libro.celdaNumero(fila, 7, Number(c.limite_credito));
    libro.celdaNumero(fila, 8, saldo);
    libro.celdaNumero(fila, 9, Math.max(0, Number(c.limite_credito) - saldo));
    libro.celdaNumero(fila, 10, visitas, '0');
    if (ultimo) libro.celdaFecha(fila, 11, ultimo, true);
    libro.celdaTexto(fila, 12, c.notas);
    libro.celdaTexto(fila, 13, c.estado);
  }

  private filaBitacora(
    libro: LibroExportacion,
    fila: number,
    e: BitacoraExportFila,
    verEsperado: boolean,
    zona: string,
  ): void {
    const ocultar = e.entidad === 'movimiento_caja' && !verEsperado;
    const antes = ocultar ? redactarJson(e.datos_antes) : e.datos_antes;
    const despues = ocultar ? redactarJson(e.datos_despues) : e.datos_despues;
    const usuario = e.usuario
      ? [e.usuario.persona.nombres, e.usuario.persona.apellidos].filter(Boolean).join(' ').trim()
      : 'Sistema';
    libro.celdaFecha(fila, 1, e.fecha);
    libro.celdaTexto(fila, 2, horaEnZona(e.fecha, zona));
    libro.celdaTexto(fila, 3, usuario || 'Sistema');
    libro.celdaTexto(fila, 4, e.sucursal?.nombre ?? '—');
    libro.celdaTexto(fila, 5, e.accion);
    libro.celdaTexto(fila, 6, e.entidad ?? '—');
    libro.celdaTexto(fila, 7, detalleBitacoraLegible(e.descripcion, antes, despues));
  }

  private async metaBase(ctx: ContextoSolicitud, tituloHoja: string, lineasFiltro: string[]) {
    const [org, suc] = await Promise.all([
      this.datos.nombreOrganizacion(ctx.organizacionId),
      this.datos.nombreSucursal(ctx.organizacionId, ctx.sucursalId),
    ]);
    if (!suc) throw new NoEncontrado('La sucursal');
    const ahora = new Date();
    return {
      negocio: org ?? 'Negocio',
      sucursal: suc.nombre,
      generadoTexto: textoFechaHoraZona(ahora, suc.zona_horaria),
      tituloHoja: tituloHoja,
      lineasFiltro,
      zona: suc.zona_horaria,
      dia: diaCalendarioEnZona(ahora, suc.zona_horaria),
      sucursalNombre: suc.nombre,
    };
  }

  private nombre(meta: Awaited<ReturnType<ExportarService['metaBase']>>, prefijo: string): string {
    return nombreArchivoXlsx(prefijo, meta.sucursalNombre, meta.dia);
  }

  private lineasFiltroProductos(f: ExportarProductos): string[] {
    const l: string[] = [];
    if (f.buscar) l.push(`Búsqueda: ${f.buscar}`);
    if (f.categoria) l.push(`Categoría id: ${f.categoria}`);
    if (f.estado) l.push(`Estado: ${f.estado}`);
    if (f.soloBajos) l.push('Solo bajo mínimo de stock');
    return l;
  }

  private lineasFiltroBitacora(f: ExportarBitacora): string[] {
    const l: string[] = [];
    if (f.usuarioId) l.push(`Usuario id: ${f.usuarioId}`);
    if (f.accion) l.push(`Acción: ${f.accion}`);
    if (f.entidad) l.push(`Entidad: ${f.entidad}`);
    if (f.desde) l.push(`Desde: ${f.desde}`);
    if (f.hasta) l.push(`Hasta: ${f.hasta}`);
    return l;
  }

  private filtrosBitacora(ctx: ContextoSolicitud, f: ExportarBitacora, zona: string) {
    const alcance = ctx.permisos['bitacora.ver'] ?? 'false';
    const soloSucursal = !ctx.esPropietario && alcance !== 'TODAS' ? ctx.sucursalId : null;
    return {
      organizacionId: ctx.organizacionId,
      soloSucursalId: soloSucursal,
      usuarioId: f.usuarioId,
      accion: f.accion,
      entidad: f.entidad,
      fechaDesde: f.desde ? instanteEnZona(f.desde, 0, zona) : undefined,
      fechaHastaExclusiva: f.hasta ? instanteEnZona(f.hasta, 24 * 60, zona) : undefined,
    };
  }
}

function horaEnZona(fecha: Date, zona: string): string {
  return new Intl.DateTimeFormat('es-BO', {
    timeZone: zona,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(fecha);
}

function redactarJson(valor: unknown): unknown {
  if (valor === null || valor === undefined) return valor;
  if (Array.isArray(valor)) return valor.map(redactarJson);
  if (typeof valor !== 'object') return valor;
  const resultado: Record<string, unknown> = {};
  for (const [clave, contenido] of Object.entries(valor as Record<string, unknown>)) {
    resultado[clave] = CAMPOS_SENSIBLES_CAJA.has(clave) ? null : redactarJson(contenido);
  }
  return resultado;
}