import { HttpStatus, Injectable } from '@nestjs/common';
import { costoTrasEntrada, costoTrasSalida, costoUnitarioBase, type AnularCompra, type CompraDetalle, type RegistrarCompra } from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { Prisma } from '../generated/prisma/client.js';
import { ComprasModel, type CompraFila, type OperacionesCompra } from '../models/compras.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';

/** CAPA SERVICE: una compra entra stock y recalcula el costo promedio. Anularla revierte ambas cosas. */
@Injectable()
export class ComprasService {
  constructor(
    private readonly compras: ComprasModel,
    private readonly bitacora: BitacoraService,
  ) {}

  async listar(ctx: ContextoSolicitud): Promise<CompraDetalle[]> {
    const filas = await this.compras.listar(ctx.sucursalId);
    return filas.map(aCompra);
  }

  async obtener(ctx: ContextoSolicitud, id: string): Promise<CompraDetalle> {
    const fila = await this.compras.buscar(ctx.sucursalId, id);
    if (!fila) throw new NoEncontrado('La compra');
    return aCompra(fila);
  }

  async registrar(ctx: ContextoSolicitud, d: RegistrarCompra, ahora = new Date()): Promise<CompraDetalle> {
    const fecha = fechaIso(d.fecha);
    const compra = await this.compras.transaccion(ctx.sucursalId, async (op) => {
      const proveedor = await op.buscarProveedor(d.proveedorId);
      if (!proveedor || proveedor.estado !== 'ACTIVO') throw new NoEncontrado('El proveedor');
      const items = [...d.items]
        .map((item, indice) => ({ item, indice }))
        .sort((a, b) => a.item.productoId.localeCompare(b.item.productoId) || a.indice - b.indice)
        .map((f) => f.item);
      await op.bloquearProductos(items.map((i) => i.productoId));

      const cero = new Prisma.Decimal(0);
      let subtotal = cero;
      const preparadas: {
        productoId: string;
        nombre: string;
        presentacionId: string | null;
        cantidad: Prisma.Decimal;
        factor: Prisma.Decimal;
        cantidadBase: Prisma.Decimal;
        costoUnitario: Prisma.Decimal;
        costoBase: string;
        subtotal: Prisma.Decimal;
        stock: string;
        costo: string;
      }[] = [];

      for (const item of items) {
        const producto = await op.bloquearProducto(item.productoId);
        if (!producto || producto.estado !== 'ACTIVO') throw new NoEncontrado('El producto');
        if (!producto.controla_stock || producto.tipo === 'COMBO' || producto.tipo === 'PREPARADO') {
          throw new ErrorNegocio(
            'PRODUCTO_SIN_STOCK',
            `${producto.nombre} no recibe compras de stock.`,
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
        let factor = new Prisma.Decimal(1);
        if (item.presentacionId) {
          const presentacion = await op.buscarPresentacion(item.productoId, item.presentacionId);
          if (!presentacion) throw new NoEncontrado('La presentación');
          factor = presentacion.factor;
        }
        const cantidad = new Prisma.Decimal(item.cantidad);
        const costoUnitario = new Prisma.Decimal(item.costoUnitario).toDecimalPlaces(4);
        const cantidadBase = cantidad.mul(factor).toDecimalPlaces(3);
        const costoBase = costoUnitarioBase(costoUnitario.toFixed(4), factor.toFixed(3));
        const saldo = costoTrasEntrada(
          producto.stock_actual.toFixed(3),
          producto.costo_promedio.toFixed(4),
          cantidadBase.toFixed(3),
          costoBase,
        );
        const linea = cantidad.mul(costoUnitario).toDecimalPlaces(2);
        subtotal = subtotal.plus(linea);
        preparadas.push({
          productoId: producto.id,
          nombre: producto.nombre,
          presentacionId: item.presentacionId ?? null,
          cantidad,
          factor,
          cantidadBase,
          costoUnitario,
          costoBase,
          subtotal: linea,
          stock: saldo.stock,
          costo: saldo.costo,
        });
        await op.fijarSaldo(producto.id, new Prisma.Decimal(saldo.stock), new Prisma.Decimal(saldo.costo));
      }

      const descuento = new Prisma.Decimal(d.descuento ?? 0);
      if (descuento.gt(subtotal)) {
        throw new ErrorNegocio('DESCUENTO_MAYOR', 'El descuento no puede ser mayor que el subtotal.', HttpStatus.BAD_REQUEST);
      }
      const total = subtotal.minus(descuento);
      const credito = d.condicion === 'CREDITO';
      const numero = await op.siguienteNumero();
      const creada = await op.crearCompra({
        proveedor_id: proveedor.id,
        numero,
        numero_documento: vacio(d.numeroDocumento),
        fecha,
        condicion: d.condicion,
        vence_en: credito ? sumarDias(fecha, proveedor.dias_credito) : null,
        subtotal,
        descuento,
        total,
        saldo: credito ? total : cero,
        registrada_por_id: ctx.usuarioId,
      });

      const itemsApi: CompraDetalle['items'] = [];
      for (const linea of preparadas) {
        const item = await op.crearItem(creada.id, {
          producto_id: linea.productoId,
          presentacion_id: linea.presentacionId,
          cantidad: linea.cantidad,
          factor: linea.factor,
          cantidad_base: linea.cantidadBase,
          costo_unitario: linea.costoUnitario,
          subtotal: linea.subtotal,
        });
        await op.movimiento({
          producto_id: linea.productoId,
          tipo: 'COMPRA',
          cantidad: linea.cantidadBase,
          costo_unitario: new Prisma.Decimal(linea.costoBase),
          saldo_resultante: new Prisma.Decimal(linea.stock),
          referencia_tipo: 'compra_item',
          referencia_id: item.id,
          motivo: `Compra N.º ${numero}`,
          usuario_id: ctx.usuarioId,
          fecha: ahora,
        });
        itemsApi.push({
          id: item.id,
          productoId: linea.productoId,
          nombre: linea.nombre,
          presentacionId: linea.presentacionId,
          cantidad: Number(linea.cantidad),
          factor: Number(linea.factor),
          cantidadBase: Number(linea.cantidadBase),
          costoUnitario: Number(linea.costoUnitario),
          subtotal: Number(linea.subtotal),
        });
      }

      return {
        id: creada.id,
        numero,
        fecha: d.fecha,
        numeroDocumento: vacio(d.numeroDocumento),
        condicion: d.condicion,
        subtotal: Number(subtotal),
        descuento: Number(descuento),
        total: Number(total),
        saldo: credito ? Number(total) : 0,
        estado: 'REGISTRADA' as const,
        motivoAnulacion: null,
        proveedor: { id: proveedor.id, razonSocial: proveedor.razon_social },
        items: itemsApi,
      };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'registrar_compra',
      entidad: 'compra',
      entidad_id: compra.id,
      descripcion: `Compra N.º ${compra.numero} · ${compra.proveedor.razonSocial}`.slice(0, 500),
      datos_despues: { total: compra.total, items: compra.items.length },
    });
    return compra;
  }

  async anular(ctx: ContextoSolicitud, id: string, d: AnularCompra, ahora = new Date()): Promise<CompraDetalle> {
    const compra = await this.compras.transaccion(ctx.sucursalId, async (op) => {
      const actual = await op.bloquearCompra(id);
      if (!actual) throw new NoEncontrado('La compra');
      if (actual.estado !== 'REGISTRADA') {
        throw new ErrorNegocio('COMPRA_ANULADA', 'La compra ya está anulada.', HttpStatus.CONFLICT);
      }
      if ((await op.pagosVigentes(id)) > 0) {
        throw new ErrorNegocio(
          'COMPRA_CON_PAGOS',
          'La compra tiene pagos registrados. Anúlalos antes de anular la compra.',
          HttpStatus.CONFLICT,
        );
      }
      await op.bloquearProductos(actual.items.map((i) => i.producto_id));
      for (const item of [...actual.items].reverse()) {
        const producto = await op.bloquearProducto(item.producto_id);
        if (!producto) throw new NoEncontrado('El producto');
        const costoBase = costoUnitarioBase(item.costo_unitario.toFixed(4), item.factor.toFixed(3));
        const saldo = costoTrasSalida(
          producto.stock_actual.toFixed(3),
          producto.costo_promedio.toFixed(4),
          item.cantidad_base.toFixed(3),
          costoBase,
        );
        if (!saldo) {
          throw new ErrorNegocio(
            'SIN_STOCK',
            `No hay stock suficiente para anular la compra de ${item.producto.nombre}.`,
            HttpStatus.CONFLICT,
          );
        }
        const stock = new Prisma.Decimal(saldo.stock);
        await op.fijarSaldo(producto.id, stock, new Prisma.Decimal(saldo.costo));
        await op.movimiento({
          producto_id: producto.id,
          tipo: 'ANULACION_COMPRA',
          cantidad: item.cantidad_base.neg(),
          costo_unitario: new Prisma.Decimal(costoBase),
          saldo_resultante: stock,
          referencia_tipo: 'compra_item',
          referencia_id: item.id,
          motivo: d.motivo,
          usuario_id: ctx.usuarioId,
          fecha: ahora,
        });
      }
      const ok = await op.anular(id, d.motivo, ahora);
      if (!ok) throw new ErrorNegocio('COMPRA_ANULADA', 'La compra ya está anulada.', HttpStatus.CONFLICT);
      return aCompra({ ...actual, estado: 'ANULADA', motivo_anulacion: d.motivo, saldo: new Prisma.Decimal(0) });
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'anular_compra',
      entidad: 'compra',
      entidad_id: id,
      descripcion: `Anulación de compra N.º ${compra.numero}: ${d.motivo}`.slice(0, 500),
      datos_despues: { estado: 'ANULADA' },
    });
    return compra;
  }
}

function aCompra(c: CompraFila): CompraDetalle {
  return {
    id: c.id,
    numero: c.numero,
    fecha: fechaCorta(c.fecha),
    numeroDocumento: c.numero_documento,
    condicion: c.condicion,
    subtotal: Number(c.subtotal),
    descuento: Number(c.descuento),
    total: Number(c.total),
    saldo: Number(c.saldo),
    estado: c.estado,
    motivoAnulacion: c.motivo_anulacion,
    proveedor: { id: c.proveedor.id, razonSocial: c.proveedor.razon_social },
    items: c.items.map((i) => ({
      id: i.id,
      productoId: i.producto_id,
      nombre: i.producto.nombre,
      presentacionId: i.presentacion_id,
      cantidad: Number(i.cantidad),
      factor: Number(i.factor),
      cantidadBase: Number(i.cantidad_base),
      costoUnitario: Number(i.costo_unitario),
      subtotal: Number(i.subtotal),
    })),
  };
}

function fechaIso(texto: string): Date {
  const partes = texto.split('-').map((n) => Number(n));
  const anio = partes[0] ?? 0;
  const mes = partes[1] ?? 0;
  const dia = partes[2] ?? 0;
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) {
    throw new ErrorNegocio('FECHA_INVALIDA', 'La fecha no es válida.', HttpStatus.BAD_REQUEST);
  }
  return fecha;
}

function fechaCorta(fecha: Date): string {
  const mes = String(fecha.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getUTCDate()).padStart(2, '0');
  return `${fecha.getUTCFullYear()}-${mes}-${dia}`;
}

function sumarDias(fecha: Date, dias: number): Date {
  const copia = new Date(fecha.getTime());
  copia.setUTCDate(copia.getUTCDate() + dias);
  return copia;
}

function vacio(valor: string | null | undefined): string | null {
  if (valor == null) return null;
  const texto = valor.trim();
  return texto.length > 0 ? texto : null;
}
