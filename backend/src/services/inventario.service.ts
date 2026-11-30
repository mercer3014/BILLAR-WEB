import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  AjusteInventario,
  ClaseAjuste,
  ConteoInventario,
  ResultadoAjuste,
  ResultadoConteo,
  TipoMovimientoInventarioApi,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { Prisma } from '../generated/prisma/client.js';
import { InventarioModel, type OperacionesInventario } from '../models/inventario.model.js';
import type { ProductoBloqueado } from '../models/stock-tx.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';

const AJUSTE: Record<ClaseAjuste, { tipo: TipoMovimientoInventarioApi; entra: boolean }> = {
  MERMA: { tipo: 'MERMA', entra: false },
  ROTURA: { tipo: 'MERMA', entra: false },
  CONSUMO_INTERNO: { tipo: 'CONSUMO_INTERNO', entra: false },
  ENTRADA: { tipo: 'AJUSTE_ENTRADA', entra: true },
  SALIDA: { tipo: 'AJUSTE_SALIDA', entra: false },
};

/** CAPA SERVICE: ajustes con motivo y conteo físico. El conteo deja el stock en lo contado. */
@Injectable()
export class InventarioService {
  constructor(
    private readonly inventario: InventarioModel,
    private readonly bitacora: BitacoraService,
  ) {}

  async ajustar(ctx: ContextoSolicitud, d: AjusteInventario, ahora = new Date()): Promise<ResultadoAjuste> {
    const regla = AJUSTE[d.clase];
    const motivo = d.clase === 'ROTURA' && !d.motivo.toLocaleLowerCase('es').startsWith('rotura')
      ? `Rotura: ${d.motivo}`.slice(0, 200)
      : d.motivo;
    const resultado = await this.inventario.transaccion(ctx.sucursalId, async (op) => {
      const producto = await exigirConStock(op, d.productoId);
      const cantidad = new Prisma.Decimal(d.cantidad);
      const stock = regla.entra ? producto.stock_actual.plus(cantidad) : producto.stock_actual.minus(cantidad);
      if (stock.isNeg()) {
        throw new ErrorNegocio(
          'SIN_STOCK',
          `No hay stock suficiente de ${producto.nombre}. Quedan ${Number(producto.stock_actual)}.`,
          HttpStatus.CONFLICT,
        );
      }
      const turno = await op.turnoAbierto(ctx.usuarioId);
      await op.fijarSaldo(producto.id, stock, producto.costo_promedio);
      await op.movimiento({
        producto_id: producto.id,
        tipo: regla.tipo,
        clase_ajuste: d.clase,
        turno_id: turno?.id ?? null,
        cantidad: regla.entra ? cantidad : cantidad.neg(),
        costo_unitario: producto.costo_promedio,
        saldo_resultante: stock,
        motivo,
        usuario_id: ctx.usuarioId,
        fecha: ahora,
      });
      return { productoId: producto.id, nombre: producto.nombre, stock: Number(stock), costo: Number(producto.costo_promedio), tipo: regla.tipo };
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'ajustar',
      entidad: 'producto',
      entidad_id: resultado.productoId,
      descripcion: `${d.clase} ${d.cantidad} × ${resultado.nombre}: ${motivo}`.slice(0, 500),
      datos_despues: { stock: resultado.stock, tipo: resultado.tipo },
    });
    return { productoId: resultado.productoId, stock: resultado.stock, costo: resultado.costo, tipo: resultado.tipo };
  }

  async contar(ctx: ContextoSolicitud, d: ConteoInventario, ahora = new Date()): Promise<ResultadoConteo> {
    const lineas = [...d.lineas].sort((a, b) => a.productoId.localeCompare(b.productoId));
    const resultado = await this.inventario.transaccion(ctx.sucursalId, async (op) => {
      await op.bloquearNumeroConteo();
      const numero = await op.siguienteNumeroConteo();
      const conteo = await op.crearConteo({
        numero,
        observacion: d.observacion?.trim() ? d.observacion.trim() : null,
        usuarioId: ctx.usuarioId,
        fecha: ahora,
      });
      const detalle: ResultadoConteo['lineas'] = [];
      for (const linea of lineas) {
        const producto = await exigirConStock(op, linea.productoId);
        const contado = new Prisma.Decimal(linea.stockContado);
        const diferencia = contado.minus(producto.stock_actual);
        if (!diferencia.isZero()) {
          await op.fijarSaldo(producto.id, contado, producto.costo_promedio);
          await op.movimiento({
            producto_id: producto.id,
            tipo: 'CONTEO',
            cantidad: diferencia,
            costo_unitario: producto.costo_promedio,
            saldo_resultante: contado,
            referencia_tipo: 'conteo_inventario',
            referencia_id: conteo.id,
            motivo: 'Conteo físico',
            usuario_id: ctx.usuarioId,
            fecha: ahora,
          });
        }
        await op.crearDetalle({
          conteoId: conteo.id,
          productoId: producto.id,
          stockSistema: producto.stock_actual,
          stockContado: contado,
          diferencia,
        });
        detalle.push({
          productoId: producto.id,
          nombre: producto.nombre,
          stockSistema: Number(producto.stock_actual),
          stockContado: linea.stockContado,
          diferencia: Number(diferencia),
        });
      }
      return { id: conteo.id, numero, lineas: detalle };
    });
    const diferencias = resultado.lineas.filter((l) => l.diferencia !== 0).length;
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'contar',
      entidad: 'conteo_inventario',
      entidad_id: resultado.id,
      descripcion: `Conteo N.º ${resultado.numero}: ${diferencias} diferencias`,
      datos_despues: { numero: resultado.numero, lineas: resultado.lineas.length },
    });
    return resultado;
  }
}

async function exigirConStock(op: OperacionesInventario, productoId: string): Promise<ProductoBloqueado> {
  const producto = await op.bloquearProducto(productoId);
  if (!producto || producto.estado !== 'ACTIVO') throw new NoEncontrado('El producto');
  if (!producto.controla_stock) {
    throw new ErrorNegocio('SIN_CONTROL_STOCK', `${producto.nombre} no controla stock.`, HttpStatus.UNPROCESSABLE_ENTITY);
  }
  return producto;
}
