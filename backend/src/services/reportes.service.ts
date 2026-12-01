import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ETIQUETA_CLASE_MERMA,
  acumularSesionHeatmap,
  celdaMontoCsv,
  generarCsv,
  instanteEnZona,
  matrizHeatmapVacia,
  normalizarClaseMerma,
  totalVentasBruto,
  totalVentasConfirmado,
  totalVentasPendiente,
  type ExportarReportes,
  type FiltroReportes,
  type FilaMesaReporte,
  type FilaProductoReporte,
  type FilaStockValorizado,
  type FilaTipoMesaReporte,
  type FilaTurnoReporte,
  type ReporteMermas,
  type ReporteResumen,
  type SeccionExportarReporte,
  type TopProductoMerma,
} from '@taco/shared';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { Prisma } from '../generated/prisma/client.js';
import { ReportesModel, type PagoReporteFila, type RangoJornada } from '../models/reportes.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { agruparVentas, contarCobros } from './caja.service.js';
import { cerrarTotalesPorClase, iniciarTotalesPorClase } from './mermas.service.js';
import type { PagoTurnoFila } from '../models/caja.model.js';

/** CAPA SERVICE: reportes de ventas, mesas, productos y turnos. */
@Injectable()
export class ReportesService {
  constructor(private readonly reportes: ReportesModel) {}

  async resumen(ctx: ContextoSolicitud, filtro: FiltroReportes): Promise<ReporteResumen> {
    const sucursalIds = await this.resolverSucursales(ctx, filtro.sucursalId);
    const rango = this.rangoDeFechas(filtro, sucursalIds);
    const [sucursales, zona] = await Promise.all([
      this.reportes.nombresSucursales(sucursalIds),
      this.reportes.zonaHorariaSucursal(ctx.sucursalId),
    ]);
    const desdeFecha = instanteEnZona(filtro.desde, 0, zona);
    const hastaFechaExclusiva = instanteEnZona(filtro.hasta, 24 * 60, zona);

    const [pagos, items, descuentos, anuladas, sesiones, itemsProd, stock, turnos, mermasFilas] = await Promise.all([
      this.reportes.pagosPorJornada(rango),
      this.reportes.totalesItems(rango),
      this.reportes.totalDescuentos(rango),
      this.reportes.cuentasAnuladas(rango),
      this.reportes.sesionesMesas(rango),
      this.reportes.itemsProductosVendidos(rango),
      this.reportes.stockValorizado(sucursalIds),
      this.reportes.turnosCerrados(rango),
      this.reportes.mermasEnRango(rango, desdeFecha, hastaFechaExclusiva),
    ]);

    const ventasPagos = pagos.map(aPagoVentas);
    const ventas = agruparVentas(ventasPagos);

    const porMesa = this.agruparMesas(sesiones);
    const porTipo = this.agruparTiposMesa(porMesa);
    const heatmap = this.construirHeatmap(sesiones);
    const masVendidos = this.agruparProductos(itemsProd);
    const stockValorizado = this.valorizarStock(stock);
    const cierres = this.mapearTurnos(turnos);
    const mermas = this.agruparMermas(mermasFilas);

    return {
      desde: filtro.desde,
      hasta: filtro.hasta,
      sucursales,
      ventas: {
        ventas,
        totalConfirmado: totalVentasConfirmado(ventas),
        totalPendiente: totalVentasPendiente(ventas),
        totalBruto: totalVentasBruto(ventas),
        tiempoConsumo: {
          tiempo: Number(items.tiempo),
          consumo: Number(items.consumo),
        },
        descuentos: Number(descuentos),
        anulaciones: { cantidad: anuladas.cantidad, monto: Number(anuladas.monto) },
        cantidadCobros: contarCobros(ventasPagos),
      },
      mesas: { porMesa, porTipo, heatmap },
      productos: {
        masVendidos,
        stockValorizado,
        totalStockValorizado: stockValorizado.reduce((s, f) => s + f.valor, 0),
      },
      turnos: {
        cierres,
        totalSangrias: cierres.reduce((s, t) => s + t.sangrias, 0),
      },
      mermas,
    };
  }

  async exportarCsv(ctx: ContextoSolicitud, filtro: ExportarReportes): Promise<string> {
    const datos = await this.resumen(ctx, filtro);
    const seccion = filtro.seccion;
    const filas: string[][] = [[`Reportes ${datos.desde} a ${datos.hasta}`]];

    const incluir = (s: SeccionExportarReporte) => seccion === 'completo' || seccion === s;

    if (incluir('ventas')) {
      filas.push([], ['Ventas por método']);
      filas.push(['Método', 'Confirmado', 'Pendiente']);
      for (const v of datos.ventas.ventas) {
        filas.push([v.nombre, celdaMontoCsv(v.confirmado.total), celdaMontoCsv(v.pendiente.total)]);
      }
      filas.push(
        ['Total bruto', celdaMontoCsv(datos.ventas.totalBruto)],
        ['Tiempo', celdaMontoCsv(datos.ventas.tiempoConsumo.tiempo)],
        ['Consumo', celdaMontoCsv(datos.ventas.tiempoConsumo.consumo)],
        ['Descuentos', celdaMontoCsv(datos.ventas.descuentos)],
        ['Anulaciones', String(datos.ventas.anulaciones.cantidad), celdaMontoCsv(datos.ventas.anulaciones.monto)],
      );
    }

    if (incluir('mesas')) {
      filas.push([], ['Uso de mesas']);
      filas.push(['Mesa', 'Tipo', 'Minutos', 'Facturación']);
      for (const m of datos.mesas.porMesa) {
        filas.push([m.nombre, m.tipo, String(Math.round(m.minutosJugados)), celdaMontoCsv(m.facturacion)]);
      }
    }

    if (incluir('productos')) {
      filas.push([], ['Productos más vendidos']);
      filas.push(['Código', 'Nombre', 'Cantidad', 'Venta', 'Costo', 'Margen']);
      for (const p of datos.productos.masVendidos) {
        filas.push([
          p.codigo,
          p.nombre,
          p.cantidad.toFixed(3).replace('.', ','),
          celdaMontoCsv(p.venta),
          celdaMontoCsv(p.costo),
          celdaMontoCsv(p.margen),
        ]);
      }
      filas.push([], ['Stock valorizado']);
      filas.push(['Código', 'Nombre', 'Stock', 'Costo unit.', 'Valor']);
      for (const s of datos.productos.stockValorizado) {
        filas.push([
          s.codigo,
          s.nombre,
          s.stock.toFixed(3).replace('.', ','),
          celdaMontoCsv(s.costoUnitario),
          celdaMontoCsv(s.valor),
        ]);
      }
    }

    if (incluir('turnos')) {
      filas.push([], ['Cierres de turno']);
      filas.push(['N.º', 'Sucursal', 'Cajero', 'Jornada', 'Diferencia', 'Sangrías', 'Arqueo']);
      for (const t of datos.turnos.cierres) {
        filas.push([
          String(t.numero),
          t.sucursal,
          t.cajero,
          t.fechaOperativa,
          t.diferencia == null ? '' : celdaMontoCsv(t.diferencia),
          celdaMontoCsv(t.sangrias),
          t.estadoArqueo ?? '',
        ]);
      }
    }

    if (incluir('mermas')) {
      filas.push([], ['Mermas por clase']);
      filas.push(['Clase', 'Registros', 'Unidades', 'Costo (Bs)']);
      for (const c of datos.mermas.porClase) {
        filas.push([
          ETIQUETA_CLASE_MERMA[c.clase],
          String(c.cantidadRegistros),
          c.unidades.toFixed(3).replace('.', ','),
          celdaMontoCsv(c.costoTotal),
        ]);
      }
      filas.push(['Total mermas', String(datos.mermas.totalRegistros), datos.mermas.totalUnidades.toFixed(3).replace('.', ','), celdaMontoCsv(datos.mermas.totalCosto)]);
      if (datos.mermas.topProductos.length > 0) {
        filas.push([], ['Top 5 productos con más merma']);
        filas.push(['Código', 'Producto', 'Cantidad', 'Costo (Bs)']);
        for (const p of datos.mermas.topProductos) {
          filas.push([p.codigo, p.nombre, p.cantidad.toFixed(3).replace('.', ','), celdaMontoCsv(p.costoTotal)]);
        }
      }
    }

    return generarCsv(filas);
  }

  private rangoDeFechas(filtro: FiltroReportes, sucursalIds: string[]): RangoJornada {
    return {
      sucursalIds,
      desde: new Date(`${filtro.desde}T00:00:00.000Z`),
      hasta: new Date(`${filtro.hasta}T00:00:00.000Z`),
    };
  }

  private async resolverSucursales(ctx: ContextoSolicitud, sucursalId?: string): Promise<string[]> {
    const alcance = (ctx.permisos['reportes.ver'] ?? '').toUpperCase();
    const veTodas = ctx.esPropietario === true || alcance === 'TODAS';

    if (!veTodas) {
      if (sucursalId && sucursalId !== 'todas' && sucursalId !== ctx.sucursalId) {
        throw new ErrorNegocio('SUCURSAL_DENEGADA', 'Solo puedes ver reportes de tu sucursal.', HttpStatus.FORBIDDEN);
      }
      return [ctx.sucursalId];
    }

    if (!sucursalId || sucursalId === 'todas') {
      return this.reportes.idsSucursalesOrganizacion(ctx.organizacionId);
    }

    const s = await this.reportes.exigirSucursalOrganizacion(ctx.organizacionId, sucursalId);
    return [s.id];
  }

  private agruparMesas(
    sesiones: Awaited<ReturnType<ReportesModel['sesionesMesas']>>,
  ): FilaMesaReporte[] {
    const mapa = new Map<string, FilaMesaReporte>();
    for (const s of sesiones) {
      const mesa = s.mesa;
      const fila =
        mapa.get(mesa.id) ??
        ({
          mesaId: mesa.id,
          codigo: mesa.codigo,
          nombre: mesa.nombre,
          tipo: mesa.tipo_mesa.nombre,
          minutosJugados: 0,
          facturacion: 0,
        } satisfies FilaMesaReporte);
      const minutos =
        s.minutos_jugados ??
        (s.termina_en ? Math.max(0, Math.round((s.termina_en.getTime() - s.inicia_en.getTime()) / 60_000)) : 0);
      fila.minutosJugados += minutos;
      fila.facturacion += Number(s.monto_tiempo ?? 0);
      mapa.set(mesa.id, fila);
    }
    return [...mapa.values()].sort((a, b) => b.facturacion - a.facturacion);
  }

  private agruparTiposMesa(porMesa: FilaMesaReporte[]): FilaTipoMesaReporte[] {
    const mapa = new Map<string, FilaTipoMesaReporte>();
    for (const m of porMesa) {
      const fila = mapa.get(m.tipo) ?? { tipo: m.tipo, minutosJugados: 0, facturacion: 0 };
      fila.minutosJugados += m.minutosJugados;
      fila.facturacion += m.facturacion;
      mapa.set(m.tipo, fila);
    }
    return [...mapa.values()].sort((a, b) => b.facturacion - a.facturacion);
  }

  private construirHeatmap(sesiones: Awaited<ReturnType<ReportesModel['sesionesMesas']>>): number[][] {
    const matriz = matrizHeatmapVacia();
    for (const s of sesiones) {
      const fin = s.termina_en ?? s.inicia_en;
      if (fin <= s.inicia_en) continue;
      acumularSesionHeatmap(matriz, s.inicia_en, fin, s.sucursal.zona_horaria);
    }
    return matriz;
  }

  private agruparProductos(
    items: Awaited<ReturnType<ReportesModel['itemsProductosVendidos']>>,
  ): FilaProductoReporte[] {
    const mapa = new Map<string, FilaProductoReporte>();
    for (const it of items) {
      const prod = it.producto;
      if (!prod || !it.producto_id) continue;
      const fila =
        mapa.get(prod.id) ??
        ({
          productoId: prod.id,
          codigo: prod.codigo,
          nombre: prod.nombre,
          cantidad: 0,
          venta: 0,
          costo: 0,
          margen: 0,
        } satisfies FilaProductoReporte);
      const cantidad = Number(it.cantidad);
      const venta = Number(it.subtotal);
      const costo = Number(it.costo_unitario) * cantidad;
      fila.cantidad += cantidad;
      fila.venta += venta;
      fila.costo += costo;
      fila.margen = fila.venta - fila.costo;
      mapa.set(prod.id, fila);
    }
    return [...mapa.values()].sort((a, b) => b.venta - a.venta).slice(0, 50);
  }

  private valorizarStock(
    productos: Awaited<ReturnType<ReportesModel['stockValorizado']>>,
  ): FilaStockValorizado[] {
    return productos.map((p) => {
      const stock = Number(p.stock_actual);
      const costo = Number(p.costo_promedio);
      return {
        productoId: p.id,
        codigo: p.codigo,
        nombre: p.nombre,
        stock,
        costoUnitario: costo,
        valor: stock * costo,
      };
    });
  }

  private mapearTurnos(turnos: Awaited<ReturnType<ReportesModel['turnosCerrados']>>): FilaTurnoReporte[] {
    return turnos.map((t) => {
      const arqueo = t.arqueos[0];
      const sangrias = t.movimientos.reduce((s, m) => s.plus(m.monto), new Prisma.Decimal(0));
      const persona = t.cajero.persona;
      const cajero = [persona.nombres, persona.apellidos].filter(Boolean).join(' ');
      return {
        turnoId: t.id,
        numero: t.numero,
        sucursal: t.sucursal.nombre,
        cajero,
        fechaOperativa: t.jornada.fecha_operativa.toISOString().slice(0, 10),
        diferencia: arqueo ? Number(arqueo.diferencia) : null,
        sangrias: Number(sangrias),
        // Lo que pasó en el conteo, esté o no dentro de la tolerancia (un faltante tolerado sigue siendo faltante)
        estadoArqueo: arqueo ? estadoDeDiferencia(Number(arqueo.diferencia)) : null,
      };
    });
  }

  private agruparMermas(
    filas: Awaited<ReturnType<ReportesModel['mermasEnRango']>>,
  ): ReporteMermas {
    const acumClase = iniciarTotalesPorClase();
    const porProducto = new Map<
      string,
      { productoId: string; codigo: string; nombre: string; cantidad: Prisma.Decimal; costo: Prisma.Decimal }
    >();
    let totalCosto = new Prisma.Decimal(0);
    let totalUnidades = new Prisma.Decimal(0);

    for (const f of filas) {
      const clase = normalizarClaseMerma(f.clase_ajuste, f.tipo, f.motivo);
      const absCant = f.cantidad.abs();
      const costoFila = absCant.mul(f.costo_unitario);
      totalCosto = totalCosto.plus(costoFila);
      totalUnidades = totalUnidades.plus(absCant);

      const c = acumClase.get(clase)!;
      c.cantidadRegistros += 1;
      c.unidades = c.unidades.plus(absCant);
      c.costoTotal = c.costoTotal.plus(costoFila);

      const prod = porProducto.get(f.producto.id) ?? {
        productoId: f.producto.id,
        codigo: f.producto.codigo,
        nombre: f.producto.nombre,
        cantidad: new Prisma.Decimal(0),
        costo: new Prisma.Decimal(0),
      };
      prod.cantidad = prod.cantidad.plus(absCant);
      prod.costo = prod.costo.plus(costoFila);
      porProducto.set(f.producto.id, prod);
    }

    const topProductos: TopProductoMerma[] = [...porProducto.values()]
      .sort((a, b) => Number(b.costo.minus(a.costo)) || Number(b.cantidad.minus(a.cantidad)))
      .slice(0, 5)
      .map((p) => ({
        productoId: p.productoId,
        codigo: p.codigo,
        nombre: p.nombre,
        cantidad: Number(p.cantidad.toDecimalPlaces(3)),
        costoTotal: Number(p.costo.toDecimalPlaces(2)),
      }));

    return {
      totalCosto: Number(totalCosto.toDecimalPlaces(2)),
      totalUnidades: Number(totalUnidades.toDecimalPlaces(3)),
      totalRegistros: filas.length,
      porClase: cerrarTotalesPorClase(acumClase),
      topProductos,
    };
  }
}

function aPagoVentas(p: PagoReporteFila): PagoTurnoFila {
  return {
    id: p.id,
    cuenta_id: p.cuenta_id,
    monto: p.monto,
    estado: p.estado,
    referencia: null,
    fecha: new Date(),
    metodo_pago: p.metodo_pago,
    cuenta: { numero: 0, mesa: null },
  };
}

/** Totales coherentes: suma directa de montos de pagos vigentes. */
export function verificarTotalesVentas(pagos: PagoReporteFila[], ventas: ReturnType<typeof agruparVentas>): boolean {
  const brutoPagos = pagos.reduce((s, p) => s.plus(p.monto), new Prisma.Decimal(0));
  return Math.abs(Number(brutoPagos) - totalVentasBruto(ventas)) < 0.01;
}

function estadoDeDiferencia(diferencia: number): 'CUADRA' | 'FALTANTE' | 'SOBRANTE' {
  if (Math.abs(diferencia) < 0.005) return 'CUADRA';
  return diferencia < 0 ? 'FALTANTE' : 'SOBRANTE';
}
