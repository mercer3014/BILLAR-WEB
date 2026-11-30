import { HttpStatus, Injectable } from '@nestjs/common';
import {
  CLASES_MERMA,
  ETIQUETA_CLASE_MERMA,
  EVENTOS_CAJA,
  EVENTOS_INVENTARIO,
  TIPO_MOVIMIENTO_POR_CLASE_MERMA,
  instanteEnZona,
  normalizarClaseMerma,
  type ClaseMerma,
  type FilaMerma,
  type FiltroMermas,
  type ProductoParaMerma,
  type RegistrarMerma,
  type RespuestaMermas,
  type ResultadoMerma,
  type TotalMermaClase,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  MermasModel,
  type CatalogoMermaFila,
  type OperacionesMerma,
  type ProductoMermaFila,
} from '../models/mermas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { urlImagenProducto } from '../utils/url-archivo.js';
import { BitacoraService } from './bitacora.service.js';
import { textoBs } from './caja.service.js';

interface LineaSalidaMerma {
  productoId: string;
  nombre: string;
  cantidad: Prisma.Decimal;
}

/**
 * CAPA SERVICE: mermas fuera de cuenta (roturas, cortesías, consumo del personal, vencidos, otras).
 * Descuenta stock (o los componentes si es combo/preparado) al costo promedio actual,
 * enlaza el turno abierto de la sucursal, registra en bitácora y avisa en tiempo real.
 */
@Injectable()
export class MermasService {
  constructor(
    private readonly mermas: MermasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async registrar(ctx: ContextoSolicitud, d: RegistrarMerma, ahora: Date = new Date()): Promise<ResultadoMerma> {
    const tipo = TIPO_MOVIMIENTO_POR_CLASE_MERMA[d.clase];
    const nota = d.nota?.trim() ? d.nota.trim() : null;

    const resultado = await this.mermas.transaccion(ctx.sucursalId, async (op) => {
      const producto = await op.buscarProductoConReceta(d.productoId);
      if (!producto || producto.estado !== 'ACTIVO') {
        throw new NoEncontrado('El producto');
      }

      const cantidad = new Prisma.Decimal(d.cantidad);
      const compuesto = producto.tipo === 'COMBO' || producto.tipo === 'PREPARADO';
      const lineas = agruparLineas(await lineasDeSalidaMerma(op, producto, cantidad, new Set()));
      if (lineas.length === 0) {
        throw new ErrorNegocio(
          'SIN_CONTROL_STOCK',
          `${producto.nombre} no controla stock.`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }

      // Bloquear todos los productos afectados en orden determinístico para evitar bloqueos cruzados
      await op.bloquearProductos(lineas.map((l) => l.productoId));

      const turno = await op.turnoAbierto(ctx.usuarioId);
      const motivoMovimiento = compuesto
        ? (nota ? `${producto.nombre} — ${nota}` : producto.nombre).slice(0, 200)
        : nota ?? undefined;

      const bloqueados: {
        productoId: string;
        nombre: string;
        cantidad: Prisma.Decimal;
        costo: Prisma.Decimal;
        nuevoSaldo: Prisma.Decimal;
      }[] = [];

      for (const linea of lineas) {
        const actual = await op.leerProductoBloqueado(linea.productoId);
        if (!actual || actual.estado !== 'ACTIVO') {
          throw new NoEncontrado('El componente del producto');
        }
        if (!actual.controla_stock) {
          throw new ErrorNegocio(
            'SIN_CONTROL_STOCK',
            `${actual.nombre} no controla stock.`,
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
        const nuevoSaldo = actual.stock_actual.minus(linea.cantidad);
        if (nuevoSaldo.isNeg()) {
          throw new ErrorNegocio(
            'SIN_STOCK',
            `No hay stock suficiente de ${actual.nombre}. Quedan ${Number(actual.stock_actual)}.`,
            HttpStatus.CONFLICT,
          );
        }
        bloqueados.push({
          productoId: actual.id,
          nombre: actual.nombre,
          cantidad: linea.cantidad,
          costo: actual.costo_promedio,
          nuevoSaldo,
        });
      }

      let costoTotal = new Prisma.Decimal(0);
      let primerMovimientoId = '';
      for (const b of bloqueados) {
        await op.fijarSaldo(b.productoId, b.nuevoSaldo, b.costo);
        const mov = await op.movimiento({
          producto_id: b.productoId,
          tipo,
          clase_ajuste: d.clase,
          turno_id: turno?.id ?? null,
          cantidad: b.cantidad.neg(),
          costo_unitario: b.costo,
          saldo_resultante: b.nuevoSaldo,
          referencia_tipo: compuesto ? 'merma_combo' : undefined,
          referencia_id: compuesto ? producto.id : undefined,
          motivo: motivoMovimiento,
          usuario_id: ctx.usuarioId,
          fecha: ahora,
        });
        if (!primerMovimientoId) primerMovimientoId = mov.id;
        costoTotal = costoTotal.plus(b.costo.mul(b.cantidad));
      }

      const costoUnitario = costoTotal.div(cantidad).toDecimalPlaces(4);
      const stockRestante = compuesto ? null : Number(bloqueados[0]!.nuevoSaldo);

      return {
        id: primerMovimientoId,
        productoId: producto.id,
        productoNombre: producto.nombre,
        cantidad: d.cantidad,
        clase: d.clase,
        tipo,
        costoUnitario: Number(costoUnitario),
        costoTotal: Number(costoTotal.toDecimalPlaces(2)),
        stockRestante,
        turnoId: turno?.id ?? null,
        componentesDescontados: bloqueados.length,
      } satisfies ResultadoMerma;
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'merma',
      entidad: 'producto',
      entidad_id: resultado.productoId,
      descripcion: `${ETIQUETA_CLASE_MERMA[resultado.clase]} · ${resultado.cantidad} × ${resultado.productoNombre} (${textoBs(resultado.costoTotal)})${nota ? ` · ${nota}` : ''}`.slice(
        0,
        500,
      ),
      datos_despues: {
        clase: resultado.clase,
        tipo: resultado.tipo,
        cantidad: resultado.cantidad,
        costoTotal: resultado.costoTotal,
        turnoId: resultado.turnoId,
        componentesDescontados: resultado.componentesDescontados,
        nota,
      },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_INVENTARIO.cambio, {});

    return resultado;
  }

  async listar(ctx: ContextoSolicitud, filtro: FiltroMermas): Promise<RespuestaMermas> {
    const zona = await this.mermas.zonaHorariaSucursal(ctx.sucursalId);
    const desde = filtro.desde ? instanteEnZona(filtro.desde, 0, zona) : undefined;
    const hastaExclusiva = filtro.hasta ? instanteEnZona(filtro.hasta, 24 * 60, zona) : undefined;

    const filas = await this.mermas.listar(ctx.sucursalId, {
      desde,
      hastaExclusiva,
      turnoId: filtro.turnoId,
      clase: filtro.clase,
    });

    const items: FilaMerma[] = [];
    const acum = iniciarTotalesPorClase();
    let totalCosto = new Prisma.Decimal(0);
    let totalUnidades = new Prisma.Decimal(0);

    for (const f of filas) {
      const clase = normalizarClaseMerma(f.clase_ajuste, f.tipo, f.motivo);
      if (filtro.clase && clase !== filtro.clase) continue;

      const absCant = f.cantidad.abs();
      const costoFila = absCant.mul(f.costo_unitario);
      totalCosto = totalCosto.plus(costoFila);
      totalUnidades = totalUnidades.plus(absCant);

      const tClase = acum.get(clase)!;
      tClase.cantidadRegistros += 1;
      tClase.unidades = tClase.unidades.plus(absCant);
      tClase.costoTotal = tClase.costoTotal.plus(costoFila);

      const nombreUsuario = [f.usuario.persona.nombres, f.usuario.persona.apellidos].filter(Boolean).join(' ').trim();
      items.push({
        id: f.id,
        fecha: f.fecha.toISOString(),
        productoId: f.producto.id,
        productoCodigo: f.producto.codigo,
        productoNombre: f.producto.nombre,
        unidadAbreviatura: f.producto.unidad_medida.abreviatura,
        cantidad: Number(absCant),
        clase,
        costoUnitario: Number(f.costo_unitario),
        costoTotal: Number(costoFila.toDecimalPlaces(2)),
        nota: f.motivo,
        usuario: nombreUsuario || 'Usuario',
        turnoId: f.turno_id,
        turnoNumero: f.turno?.numero ?? null,
      });
    }

    return {
      items,
      totalCosto: Number(totalCosto.toDecimalPlaces(2)),
      totalUnidades: Number(totalUnidades.toDecimalPlaces(3)),
      totalRegistros: items.length,
      porClase: cerrarTotalesPorClase(acum),
    };
  }

  async listarProductos(ctx: ContextoSolicitud, ahora: Date = new Date()): Promise<ProductoParaMerma[]> {
    const hace30Dias = new Date(ahora.getTime() - 30 * 86_400_000);
    const { productos, ventasPorProducto } = await this.mermas.listarProductosParaMerma(ctx.sucursalId, hace30Dias);
    const mapa = new Map(productos.map((p) => [p.id, p]));

    const resultado: ProductoParaMerma[] = [];
    for (const p of productos) {
      const compuesto = p.tipo === 'COMBO' || p.tipo === 'PREPARADO';
      if (compuesto) {
        const resumen = resumenCompuesto(p, mapa, new Set());
        if (!resumen.tieneInsumosStock) continue;
        resultado.push({
          id: p.id,
          codigo: p.codigo,
          codigoBarras: p.codigo_barras,
          nombre: p.nombre,
          tipo: p.tipo,
          categoria: p.categoria.nombre,
          unidadAbreviatura: p.unidad_medida.abreviatura,
          stock: resumen.stockArmable,
          costo: Number(resumen.costo.toDecimalPlaces(2)),
          imagenUrl: urlImagenProducto(p.imagen),
          vendidos: ventasPorProducto.get(p.id) ?? 0,
        });
      } else if (p.controla_stock) {
        resultado.push({
          id: p.id,
          codigo: p.codigo,
          codigoBarras: p.codigo_barras,
          nombre: p.nombre,
          tipo: p.tipo,
          categoria: p.categoria.nombre,
          unidadAbreviatura: p.unidad_medida.abreviatura,
          stock: Number(p.stock_actual),
          costo: Number(p.costo_promedio.toDecimalPlaces(2)),
          imagenUrl: urlImagenProducto(p.imagen),
          vendidos: ventasPorProducto.get(p.id) ?? 0,
        });
      }
    }

    // Los más vendidos primero; a igualdad de ventas, orden alfabético en español
    resultado.sort((a, b) => b.vendidos - a.vendidos || a.nombre.localeCompare(b.nombre, 'es'));
    return resultado;
  }
}

async function lineasDeSalidaMerma(
  op: OperacionesMerma,
  producto: ProductoMermaFila,
  cantidad: Prisma.Decimal,
  visitados: Set<string>,
): Promise<LineaSalidaMerma[]> {
  if (visitados.has(producto.id)) {
    throw new ErrorNegocio('RECETA_CICLICA', 'La receta del producto se referencia a sí misma.', HttpStatus.CONFLICT);
  }
  if (producto.tipo === 'COMBO' || producto.tipo === 'PREPARADO') {
    const siguientes = new Set(visitados);
    siguientes.add(producto.id);
    const lineas: LineaSalidaMerma[] = [];
    for (const fila of producto.componentes) {
      const cant = cantidad.mul(fila.cantidad);
      const hijo = fila.componente;
      if (hijo.tipo === 'COMBO' || hijo.tipo === 'PREPARADO') {
        const completo = await op.buscarProductoConReceta(hijo.id);
        if (!completo || completo.estado !== 'ACTIVO') throw new NoEncontrado('El componente');
        lineas.push(...(await lineasDeSalidaMerma(op, completo, cant, siguientes)));
      } else if (hijo.controla_stock) {
        lineas.push({ productoId: hijo.id, nombre: hijo.nombre, cantidad: cant });
      }
    }
    return lineas;
  }
  if (!producto.controla_stock) return [];
  return [{ productoId: producto.id, nombre: producto.nombre, cantidad }];
}

function agruparLineas(lineas: LineaSalidaMerma[]): LineaSalidaMerma[] {
  const mapa = new Map<string, LineaSalidaMerma>();
  for (const linea of lineas) {
    const previa = mapa.get(linea.productoId);
    if (!previa) {
      mapa.set(linea.productoId, { ...linea });
      continue;
    }
    previa.cantidad = previa.cantidad.plus(linea.cantidad);
  }
  return [...mapa.values()];
}

function resumenCompuesto(
  producto: CatalogoMermaFila,
  mapa: Map<string, CatalogoMermaFila>,
  visitados: Set<string>,
): { tieneInsumosStock: boolean; stockArmable: number; costo: Prisma.Decimal } {
  if (visitados.has(producto.id)) {
    return { tieneInsumosStock: false, stockArmable: 0, costo: new Prisma.Decimal(0) };
  }
  const siguientes = new Set(visitados);
  siguientes.add(producto.id);

  let tieneInsumosStock = false;
  let stockArmable = Number.POSITIVE_INFINITY;
  let costo = new Prisma.Decimal(0);

  for (const c of producto.componentes) {
    const comp = c.componente;
    if (comp.tipo === 'COMBO' || comp.tipo === 'PREPARADO') {
      const completo = mapa.get(comp.id);
      if (!completo) continue;
      const sub = resumenCompuesto(completo, mapa, siguientes);
      if (!sub.tieneInsumosStock) continue;
      tieneInsumosStock = true;
      costo = costo.plus(sub.costo.mul(c.cantidad));
      const cantNecesaria = Number(c.cantidad);
      if (cantNecesaria > 0) {
        stockArmable = Math.min(stockArmable, Math.floor(sub.stockArmable / cantNecesaria));
      }
    } else if (comp.controla_stock) {
      tieneInsumosStock = true;
      costo = costo.plus(comp.costo_promedio.mul(c.cantidad));
      const cantNecesaria = Number(c.cantidad);
      if (cantNecesaria > 0) {
        stockArmable = Math.min(stockArmable, Math.floor(Number(comp.stock_actual) / cantNecesaria));
      }
    }
  }

  return {
    tieneInsumosStock,
    stockArmable: tieneInsumosStock && Number.isFinite(stockArmable) ? Math.max(0, stockArmable) : 0,
    costo,
  };
}

export function iniciarTotalesPorClase(): Map<
  ClaseMerma,
  { cantidadRegistros: number; unidades: Prisma.Decimal; costoTotal: Prisma.Decimal }
> {
  return new Map(
    CLASES_MERMA.map((clase) => [
      clase,
      { cantidadRegistros: 0, unidades: new Prisma.Decimal(0), costoTotal: new Prisma.Decimal(0) },
    ]),
  );
}

export function cerrarTotalesPorClase(
  acum: Map<ClaseMerma, { cantidadRegistros: number; unidades: Prisma.Decimal; costoTotal: Prisma.Decimal }>,
): TotalMermaClase[] {
  return CLASES_MERMA.map((clase) => {
    const v = acum.get(clase)!;
    return {
      clase,
      cantidadRegistros: v.cantidadRegistros,
      unidades: Number(v.unidades.toDecimalPlaces(3)),
      costoTotal: Number(v.costoTotal.toDecimalPlaces(2)),
    };
  });
}
