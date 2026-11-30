import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  calcularCobroTiempo,
  EVENTOS_BARRA,
  EVENTOS_CAJA,
  EVENTOS_RESERVAS,
  EVENTOS_SALON,
  limiteDescuento,
  montoDescuento,
  normalizarTarifaAplicada,
  topeDescuento,
  type AgregarItem,
  type AnularCuenta,
  type AnularItem,
  type CrearCuenta,
  type CrearDescuento,
  type CrearVentaMostrador,
  type CuentaPorCobrar,
  type DetalleCuenta,
  type DividirCuenta,
  type ResultadoDividirCuenta,
  type PagoCuentaDetalle,
  type ResultadoCalculoTiempo,
  type ResultadoCuentaAnulada,
  type ResultadoCuentaCreada,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  CuentasModel,
  type CuentaFila,
  type OperacionesCuenta,
  type PorCobrarFila,
  type ProductoVentaFila,
  type ReservaParaAbrirFila,
} from '../models/cuentas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { estadoBarraAlCrear, estadoBarraAlDividir } from '../utils/estado-barra-item.js';
import { BitacoraService } from './bitacora.service.js';

type SesionFila = CuentaFila['sesiones_mesa'][number];

export interface PartidaCalculada {
  sesion: SesionFila;
  calculo: ResultadoCalculoTiempo;
  monto: Prisma.Decimal;
}

export interface CuentaCalculada {
  /** Partidas que siguen corriendo, con el tiempo calculado en `ahora` */
  enCurso: PartidaCalculada[];
  tiempo: Prisma.Decimal;
  consumo: Prisma.Decimal;
  descuento: Prisma.Decimal;
  subtotal: Prisma.Decimal;
  total: Prisma.Decimal;
  pagado: Prisma.Decimal;
  saldo: Prisma.Decimal;
}

/**
 * CAPA SERVICE: cuentas y consumo. Los precios y montos salen siempre de la base, nunca del cliente.
 */
@Injectable()
export class CuentasService {
  constructor(
    private readonly cuentas: CuentasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async obtener(ctx: ContextoSolicitud, id: string, ahora: Date = new Date()): Promise<DetalleCuenta> {
    const cuenta = await this.cuentas.buscarPorId(ctx.sucursalId, id);
    if (!cuenta) throw new NoEncontrado('La cuenta');
    return aDetalleCuenta(cuenta, ahora);
  }

  /** Cuenta de consumo para una mesa que no cobra tiempo (barra, karaoke de consumo). */
  async crearConsumo(ctx: ContextoSolicitud, d: CrearCuenta, ahora: Date = new Date()): Promise<ResultadoCuentaCreada> {
    let creada: ResultadoCuentaCreada;
    try {
      creada = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
        const mesa = await op.bloquearMesa(d.mesaId);
        if (!mesa) throw new NoEncontrado('La mesa');
        exigirMesaActiva(mesa);
        await exigirMesaLibre(op, mesa);
        if (mesa.tipo_mesa.cobra_tiempo) {
          throw new ErrorNegocio('MESA_COBRA_TIEMPO', 'Esta mesa cobra tiempo: ábrela desde el salón.');
        }
        const turno = await exigirTurnoAbierto(op, ctx.usuarioId);
        const reserva = await resolverReservaParaAbrir(op, mesa.id, d.reservaId, ahora);
        const cuenta = await op.crearCuenta({
          turno_id: turno.id,
          jornada_id: turno.jornada_id,
          numero: await op.siguienteNumeroCuenta(),
          origen: 'MESA',
          mesa_id: mesa.id,
          cliente_id: reserva?.cliente_id ?? null,
          reserva_id: reserva?.id ?? null,
          abierta_por_id: ctx.usuarioId,
          abierta_en: ahora,
        });
        if (reserva) {
          await op.marcarReservaCumplida(reserva.id);
        }
        return { cuentaId: cuenta.id, mesaId: mesa.id, numero: cuenta.numero, reservaId: reserva?.id ?? null };
      });
    } catch (error) {
      if (esDuplicado(error)) throw errorMesaOcupada();
      throw error;
    }

    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas', accion: 'crear', entidad: 'cuenta', entidad_id: creada.cuentaId,
      descripcion: `Cuenta de consumo N.º ${creada.numero}`, datos_despues: { ...creada },
    });
    this.avisarSalon(ctx, creada.mesaId);
    if (creada.reservaId) {
      this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_RESERVAS.cambio, { reservaId: creada.reservaId });
    }
    return creada;
  }

  async agregarItem(
    ctx: ContextoSolicitud,
    cuentaId: string,
    d: AgregarItem,
    ahora: Date = new Date(),
  ): Promise<DetalleCuenta> {
    const r = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
      exigirCuentaAbierta(await op.bloquearCuenta(cuentaId));
      const producto = await op.buscarProducto(d.productoId);
      if (!producto) throw new NoEncontrado('El producto');

      const cantidad = new Prisma.Decimal(d.cantidad);
      // Un combo o preparado no descuenta su propia ficha: salen los componentes.
      const lineas = agruparLineas(await lineasDeSalida(op, producto, cantidad, new Set()));
      const descontadas: { linea: LineaSalida; saldo: Prisma.Decimal }[] = [];
      for (const linea of lineas) {
        const saldo = await op.descontarStock(linea.productoId, linea.cantidad);
        if (!saldo) {
          throw new ErrorNegocio(
            'SIN_STOCK',
            `No hay stock suficiente de ${linea.nombre}. Quedan ${Number(linea.stockVisible)}.`,
            HttpStatus.CONFLICT,
          );
        }
        descontadas.push({ linea, saldo });
      }

      const compuesto = producto.tipo === 'COMBO' || producto.tipo === 'PREPARADO';
      const costoUnitario = compuesto ? costoDeLineas(descontadas, cantidad) : producto.costo_promedio;
      const subtotal = producto.precio_venta.mul(cantidad).toDecimalPlaces(2);
      const item = await op.crearItem({
        cuenta_id: cuentaId,
        tipo: 'PRODUCTO',
        producto_id: producto.id,
        descripcion: producto.nombre,
        cantidad,
        precio_unitario: producto.precio_venta,
        costo_unitario: costoUnitario,
        subtotal,
        agregado_por_id: ctx.usuarioId,
        agregado_en: ahora,
        ...estadoBarraAlCrear(producto.va_a_barra),
      });
      for (const { linea, saldo } of descontadas) {
        await op.crearMovimientoInventario({
          producto_id: linea.productoId,
          tipo: 'VENTA',
          cantidad: linea.cantidad.neg(),
          costo_unitario: linea.costo,
          saldo_resultante: saldo,
          referencia_tipo: 'item_cuenta',
          referencia_id: item.id,
          usuario_id: ctx.usuarioId,
          fecha: ahora,
        });
      }

      const cuenta = await recalcularTotales(op, cuentaId);
      return { cuenta, itemId: item.id, producto: producto.nombre, subtotal };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas', accion: 'agregar_item', entidad: 'item_cuenta', entidad_id: r.itemId,
      descripcion: `${d.cantidad} × ${r.producto}`,
      datos_despues: { cuentaId, productoId: d.productoId, cantidad: d.cantidad, subtotal: r.subtotal.toFixed(2) },
    });
    this.avisarSalon(ctx, r.cuenta.mesa_id);
    this.avisarBarra(ctx);
    return aDetalleCuenta(r.cuenta, ahora);
  }

  /**
   * Venta de mostrador: cuenta sin mesa con uno o más productos en una sola transacción.
   * Idempotente si envían `claveIdempotencia` (cabecera o cuerpo).
   */
  async crearVentaMostrador(
    ctx: ContextoSolicitud,
    d: CrearVentaMostrador,
    clave: string | undefined,
    ahora: Date = new Date(),
  ): Promise<DetalleCuenta> {
    const hash = huellaVenta(d);
    if (clave) {
      const previa = await this.respuestaVentaPrevia(ctx, clave, hash);
      if (previa) return previa;
    }

    let detalle: DetalleCuenta;
    try {
      detalle = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
        if (clave) {
          await op.reservarClave({
            clave,
            hash_solicitud: hash,
            ruta: 'ventas',
            codigo_estado: HttpStatus.OK,
            dispositivo_id: ctx.dispositivoId,
            creada_en: ahora,
          });
        }
        const turno = await exigirTurnoAbierto(op, ctx.usuarioId);
        if (d.clienteId && !(await op.bloquearCliente(d.clienteId))) {
          throw new ErrorNegocio('CLIENTE_INVALIDO', 'El cliente no está activo en esta sucursal.', HttpStatus.BAD_REQUEST);
        }
        const cuenta = await op.crearCuenta({
          turno_id: turno.id,
          jornada_id: turno.jornada_id,
          numero: await op.siguienteNumeroCuenta(),
          origen: 'MOSTRADOR',
          mesa_id: null,
          cliente_id: d.clienteId ?? null,
          observacion: d.nota?.trim() || null,
          abierta_por_id: ctx.usuarioId,
          abierta_en: ahora,
        });

        for (const fila of d.items) {
          const producto = await op.buscarProducto(fila.productoId);
          if (!producto) throw new NoEncontrado('El producto');
          const cantidad = new Prisma.Decimal(fila.cantidad);
          const lineas = agruparLineas(await lineasDeSalida(op, producto, cantidad, new Set()));
          const descontadas: { linea: LineaSalida; saldo: Prisma.Decimal }[] = [];
          for (const linea of lineas) {
            const saldo = await op.descontarStock(linea.productoId, linea.cantidad);
            if (!saldo) {
              throw new ErrorNegocio(
                'SIN_STOCK',
                `No hay stock suficiente de ${linea.nombre}. Quedan ${Number(linea.stockVisible)}.`,
                HttpStatus.CONFLICT,
              );
            }
            descontadas.push({ linea, saldo });
          }
          const compuesto = producto.tipo === 'COMBO' || producto.tipo === 'PREPARADO';
          const costoUnitario = compuesto ? costoDeLineas(descontadas, cantidad) : producto.costo_promedio;
          const subtotal = producto.precio_venta.mul(cantidad).toDecimalPlaces(2);
          const item = await op.crearItem({
            cuenta_id: cuenta.id,
            tipo: 'PRODUCTO',
            producto_id: producto.id,
            descripcion: producto.nombre,
            cantidad,
            precio_unitario: producto.precio_venta,
            costo_unitario: costoUnitario,
            subtotal,
            agregado_por_id: ctx.usuarioId,
            agregado_en: ahora,
            ...estadoBarraAlCrear(producto.va_a_barra),
          });
          for (const { linea, saldo } of descontadas) {
            await op.crearMovimientoInventario({
              producto_id: linea.productoId,
              tipo: 'VENTA',
              cantidad: linea.cantidad.neg(),
              costo_unitario: linea.costo,
              saldo_resultante: saldo,
              referencia_tipo: 'item_cuenta',
              referencia_id: item.id,
              usuario_id: ctx.usuarioId,
              fecha: ahora,
            });
          }
        }

        const fila = await recalcularTotales(op, cuenta.id);
        const resultado = aDetalleCuenta(fila, ahora);
        if (clave) {
          await op.guardarRespuestaClave(clave, resultado as unknown as Prisma.InputJsonValue);
        }
        return resultado;
      });
    } catch (error) {
      if (clave && esDuplicado(error)) {
        const repetida = await this.respuestaVentaPrevia(ctx, clave, hash);
        if (repetida) return repetida;
      }
      throw error;
    }

    await this.bitacora.registrar(ctx, {
      modulo: 'ventas',
      accion: 'crear',
      entidad: 'cuenta',
      entidad_id: detalle.id,
      descripcion: `Venta de mostrador N.º ${detalle.numero}`,
      datos_despues: { numero: detalle.numero, total: detalle.totales.total, items: d.items },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
    this.avisarBarra(ctx);
    return detalle;
  }

  private async respuestaVentaPrevia(
    ctx: ContextoSolicitud,
    clave: string,
    hash: string,
  ): Promise<DetalleCuenta | null> {
    const fila = await this.cuentas.buscarClave(ctx.sucursalId, clave);
    if (!fila) return null;
    if (fila.hash_solicitud !== hash || fila.respuesta == null) {
      throw new ErrorNegocio(
        'CLAVE_REUTILIZADA',
        'Esta clave ya se usó con otros datos. Revisa las ventas antes de intentar de nuevo.',
        HttpStatus.CONFLICT,
      );
    }
    return fila.respuesta as unknown as DetalleCuenta;
  }

  /** Cuentas abiertas con saldo pendiente. */
  async porCobrar(ctx: ContextoSolicitud): Promise<CuentaPorCobrar[]> {
    const filas = await this.cuentas.porCobrar(ctx.sucursalId);
    return filas.map(aPorCobrar);
  }

  /**
   * Descuento sobre un ítem o sobre la cuenta. El porcentaje se calcula sobre lo que hay en este
   * momento. El límite del permiso cuenta todo lo ya descontado: no se puede sumar de a poco.
   */
  async descontar(
    ctx: ContextoSolicitud,
    cuentaId: string,
    d: CrearDescuento,
    ahora: Date = new Date(),
  ): Promise<DetalleCuenta> {
    const limite = ctx.esPropietario ? null : limiteDescuento(ctx.permisos['cuentas.descuento']);
    const r = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
      const cuenta = exigirCuentaAbierta(await op.bloquearCuenta(cuentaId));
      const c = calcularCuenta(cuenta, ahora);
      const item = d.itemId ? cuenta.items.find((i) => i.id === d.itemId) : null;
      if (item === undefined) throw new NoEncontrado('El ítem activo');

      const base = item ? item.subtotal : c.total;
      const monto = new Prisma.Decimal(montoDescuento(Number(base), d.tipo, d.valor).toFixed(2));
      const disponible = item ? Prisma.Decimal.min(item.subtotal.minus(item.descuento), c.total) : c.total;
      if (monto.lte(0)) {
        throw new ErrorNegocio('DESCUENTO_INVALIDO', 'El descuento queda en Bs 0,00.', HttpStatus.BAD_REQUEST);
      }
      if (monto.gt(disponible)) {
        throw new ErrorNegocio(
          'DESCUENTO_INVALIDO',
          `El descuento supera lo que queda por cobrar (${textoMonto(disponible)}).`,
          HttpStatus.BAD_REQUEST,
        );
      }
      if (c.total.minus(monto).lt(c.pagado)) {
        throw new ErrorNegocio(
          'DESCUENTO_BAJO_LO_PAGADO',
          `El total no puede quedar por debajo de lo ya pagado (${textoMonto(c.pagado)}).`,
          HttpStatus.CONFLICT,
        );
      }
      if (limite !== null) {
        const tope = (bruto: Prisma.Decimal) => new Prisma.Decimal(topeDescuento(Number(bruto), limite).toFixed(2));
        const seExcede =
          c.descuento.plus(monto).gt(tope(c.subtotal)) ||
          (item !== null && item.descuento.plus(monto).gt(tope(item.subtotal)));
        if (seExcede) {
          throw new ErrorNegocio(
            'LIMITE_DESCUENTO',
            `Tu límite de descuento es ${limite} % contando lo ya descontado. Pide a un encargado.`,
            HttpStatus.FORBIDDEN,
          );
        }
      }

      await op.crearDescuento({
        cuenta_id: cuentaId,
        item_id: item?.id ?? null,
        tipo: d.tipo,
        valor: new Prisma.Decimal(d.valor.toFixed(2)),
        monto,
        motivo: d.motivo,
        solicitado_por_id: ctx.usuarioId,
        fecha: ahora,
      });
      if (item) await op.descontarItem(item.id, monto);
      return {
        cuenta: await recalcularTotales(op, cuentaId),
        monto,
        sobre: item?.descripcion ?? 'la cuenta',
        descontadoAntes: c.descuento,
      };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas', accion: 'descuento', entidad: 'cuenta', entidad_id: cuentaId,
      descripcion: `${textoMonto(r.monto)} sobre ${r.sobre} · ${d.motivo}`.slice(0, 500),
      datos_antes: { descuentoTotal: r.descontadoAntes.toFixed(2) },
      datos_despues: {
        itemId: d.itemId ?? null,
        tipo: d.tipo,
        valor: d.valor,
        monto: r.monto.toFixed(2),
        motivo: d.motivo,
        descuentoTotal: r.cuenta.descuento_total.toFixed(2),
      },
    });
    this.avisarSalon(ctx, r.cuenta.mesa_id);
    return aDetalleCuenta(r.cuenta, ahora);
  }

  /**
   * Cierra una cuenta sin cobrarla: el consumo vuelve al stock, la partida queda anulada y la mesa
   * libre. Con dinero ya registrado (o por verificar) no se puede.
   */
  async anular(
    ctx: ContextoSolicitud,
    cuentaId: string,
    d: AnularCuenta,
    ahora: Date = new Date(),
  ): Promise<ResultadoCuentaAnulada> {
    const r = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
      const cuenta = await op.bloquearCuenta(cuentaId);
      if (!cuenta) throw new NoEncontrado('La cuenta');
      if (cuenta.pagos.some((p) => p.estado === 'CONFIRMADO')) {
        throw new ErrorNegocio(
          'CUENTA_CON_PAGOS',
          'La cuenta ya tiene pagos confirmados: no se puede anular.',
          HttpStatus.CONFLICT,
        );
      }
      if (cuenta.pagos.some((p) => p.estado === 'PENDIENTE')) {
        throw new ErrorNegocio(
          'CUENTA_CON_PAGOS',
          'La cuenta tiene un pago por verificar. Confírmalo o recházalo en Caja antes de anular.',
          HttpStatus.CONFLICT,
        );
      }
      exigirCuentaAbierta(cuenta);
      const antes = calcularCuenta(cuenta, ahora);

      for (const item of cuenta.items) {
        await retirarItem(op, ctx, item.id, d.motivo, ahora);
      }
      for (const { sesion, calculo } of antes.enCurso) {
        await op.cerrarPausas(sesion.id, ahora);
        await op.actualizarSesion(sesion.id, {
          estado: 'ANULADA',
          termina_en: ahora,
          minutos_jugados: calculo.minutosJugados,
          minutos_cobrados: 0,
          monto_tiempo: 0,
        });
      }
      await op.actualizarCuenta(cuentaId, {
        estado: 'ANULADA',
        cerrada_en: ahora,
        anulada_por_id: ctx.usuarioId,
        motivo_anulacion: d.motivo,
        saldo: 0,
      });
      return { cuenta, antes };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas', accion: 'anular', entidad: 'cuenta', entidad_id: cuentaId,
      descripcion: `Cuenta N.º ${r.cuenta.numero} anulada · ${d.motivo}`.slice(0, 500),
      datos_antes: {
        estado: r.cuenta.estado,
        total: r.antes.total.toFixed(2),
        tiempo: r.antes.tiempo.toFixed(2),
        items: r.cuenta.items.map((i) => ({
          descripcion: i.descripcion,
          cantidad: Number(i.cantidad),
          subtotal: i.subtotal.toFixed(2),
        })),
      },
      datos_despues: { estado: 'ANULADA', motivo: d.motivo },
    });
    this.avisarSalon(ctx, r.cuenta.mesa_id);
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
    return { cuentaId, numero: r.cuenta.numero, mesaId: r.cuenta.mesa_id };
  }

  /** El ítem no se borra: queda anulado con motivo y el stock vuelve con su movimiento. */
  async anularItem(
    ctx: ContextoSolicitud,
    cuentaId: string,
    itemId: string,
    d: AnularItem,
    ahora: Date = new Date(),
  ): Promise<DetalleCuenta> {
    const r = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
      const antes = exigirCuentaAbierta(await op.bloquearCuenta(cuentaId));
      const item = antes.items.find((i) => i.id === itemId);
      if (!item) throw new NoEncontrado('El ítem activo');
      if (item.tipo === 'TIEMPO') {
        throw new ErrorNegocio('ITEM_NO_ANULABLE', 'El tiempo de mesa no se anula como un producto.');
      }
      await retirarItem(op, ctx, itemId, d.motivo, ahora);
      return { cuenta: await recalcularTotales(op, cuentaId), item };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas', accion: 'anular_item', entidad: 'item_cuenta', entidad_id: itemId,
      descripcion: `${Number(r.item.cantidad)} × ${r.item.descripcion} · ${d.motivo}`.slice(0, 500),
      datos_antes: { cuentaId, cantidad: Number(r.item.cantidad), subtotal: r.item.subtotal.toFixed(2), estado: 'ACTIVO' },
      datos_despues: { estado: 'ANULADO', motivo: d.motivo },
    });
    this.avisarSalon(ctx, r.cuenta.mesa_id);
    this.avisarBarra(ctx);
    return aDetalleCuenta(r.cuenta, ahora);
  }

  /**
   * Parte consumo en una cuenta nueva sin mesa. El tiempo de mesa sigue en la cuenta original.
   * Idempotente si envían `claveIdempotencia` (cabecera o cuerpo).
   */
  async dividir(
    ctx: ContextoSolicitud,
    cuentaId: string,
    d: DividirCuenta,
    clave: string | undefined,
    ahora: Date = new Date(),
  ): Promise<ResultadoDividirCuenta> {
    const hash = huellaDivision(cuentaId, d);
    if (clave) {
      const previa = await this.respuestaDivisionPrevia(ctx, clave, hash);
      if (previa) return previa;
    }

    let resultado: ResultadoDividirCuenta;
    try {
      resultado = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
        if (clave) {
          await op.reservarClave({
            clave,
            hash_solicitud: hash,
            ruta: `cuentas/${cuentaId}/dividir`,
            codigo_estado: HttpStatus.OK,
            dispositivo_id: ctx.dispositivoId,
            creada_en: ahora,
          });
        }
        const r = await this.registrarDivision(op, ctx, cuentaId, d, ahora);
        if (clave) {
          await op.guardarRespuestaClave(clave, r as unknown as Prisma.InputJsonValue);
        }
        return r;
      });
    } catch (error) {
      if (clave && esDuplicado(error)) {
        const repetida = await this.respuestaDivisionPrevia(ctx, clave, hash);
        if (repetida) return repetida;
      }
      throw error;
    }

    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas',
      accion: 'dividir',
      entidad: 'cuenta',
      entidad_id: cuentaId,
      descripcion: `Cuenta N.º ${resultado.original.numero} → nueva N.º ${resultado.nueva.numero}`,
      datos_despues: {
        cuentaOrigenId: resultado.original.id,
        cuentaNuevaId: resultado.nueva.id,
        items: d.items,
        totalNueva: resultado.nueva.totales.total,
        totalOriginal: resultado.original.totales.total,
      },
    });
    this.avisarSalon(ctx, resultado.original.mesa?.id ?? null);
    this.avisarBarra(ctx);
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
    return resultado;
  }

  private async respuestaDivisionPrevia(
    ctx: ContextoSolicitud,
    clave: string,
    hash: string,
  ): Promise<ResultadoDividirCuenta | null> {
    const fila = await this.cuentas.buscarClave(ctx.sucursalId, clave);
    if (!fila) return null;
    if (fila.hash_solicitud !== hash || fila.respuesta == null) {
      throw new ErrorNegocio(
        'CLAVE_REUTILIZADA',
        'Esta clave ya se usó con otros datos. Revisa las cuentas antes de dividir de nuevo.',
        HttpStatus.CONFLICT,
      );
    }
    return fila.respuesta as unknown as ResultadoDividirCuenta;
  }

  private async registrarDivision(
    op: OperacionesCuenta,
    ctx: ContextoSolicitud,
    cuentaId: string,
    d: DividirCuenta,
    ahora: Date,
  ): Promise<ResultadoDividirCuenta> {
    const cuenta = exigirCuentaAbierta(await op.bloquearCuenta(cuentaId));
    if (cuenta.pagos.length > 0) {
      throw new ErrorNegocio(
        'CUENTA_CON_PAGOS',
        'La cuenta ya tiene pagos registrados: no se puede dividir.',
        HttpStatus.CONFLICT,
      );
    }
    if (cuenta.descuentos.some((x) => x.item_id === null) || cuenta.items.some((i) => i.descuento.gt(0))) {
      throw new ErrorNegocio(
        'CUENTA_CON_DESCUENTO',
        'Quita el descuento antes de dividir.',
        HttpStatus.CONFLICT,
      );
    }
    if (d.clienteId && !(await op.bloquearCliente(d.clienteId))) {
      throw new ErrorNegocio('CLIENTE_INVALIDO', 'El cliente no está activo en esta sucursal.', HttpStatus.BAD_REQUEST);
    }

    const movimientos = new Map(d.items.map((fila) => [fila.itemId, new Prisma.Decimal(fila.cantidad)]));
    exigirConsumoRestanteTrasDivision(cuenta, movimientos, ahora);

    const turno =
      cuenta.turno_id != null && cuenta.jornada_id != null
        ? { id: cuenta.turno_id, jornada_id: cuenta.jornada_id }
        : await exigirTurnoAbierto(op, ctx.usuarioId);

    const nueva = await op.crearCuenta({
      turno_id: turno.id,
      jornada_id: turno.jornada_id,
      numero: await op.siguienteNumeroCuenta(),
      origen: 'MOSTRADOR',
      mesa_id: null,
      cliente_id: d.clienteId ?? null,
      cuenta_origen_id: cuentaId,
      abierta_por_id: ctx.usuarioId,
      abierta_en: ahora,
    });

    for (const fila of d.items) {
      const item = cuenta.items.find((i) => i.id === fila.itemId);
      if (!item) {
        throw new ErrorNegocio('ITEM_AJENO', 'Uno de los ítems no pertenece a esta cuenta.', HttpStatus.BAD_REQUEST);
      }
      if (item.tipo === 'TIEMPO') {
        throw new ErrorNegocio('ITEM_NO_DIVISIBLE', 'El tiempo de mesa no se divide.', HttpStatus.BAD_REQUEST);
      }
      if (item.tipo !== 'PRODUCTO' && item.tipo !== 'SERVICIO') {
        throw new ErrorNegocio('ITEM_NO_DIVISIBLE', 'Ese ítem no se puede dividir.', HttpStatus.BAD_REQUEST);
      }
      const mover = new Prisma.Decimal(fila.cantidad);
      if (mover.lte(0) || mover.gt(item.cantidad)) {
        throw new ErrorNegocio(
          'CANTIDAD_INVALIDA',
          `La cantidad de «${item.descripcion}» no puede superar ${Number(item.cantidad)}.`,
          HttpStatus.BAD_REQUEST,
        );
      }
      await partirItem(op, ctx, item, cuentaId, nueva.id, nueva.numero, mover, ahora);
    }

    const original = await recalcularTotales(op, cuentaId);
    const nuevaFila = await recalcularTotales(op, nueva.id);

    return {
      original: aDetalleCuenta(original, ahora),
      nueva: aDetalleCuenta(nuevaFila, ahora),
    };
  }

  private avisarBarra(ctx: ContextoSolicitud): void {
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_BARRA.cambio, {});
  }

  private avisarSalon(ctx: ContextoSolicitud, mesaId: string | null): void {
    if (mesaId) this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId });
    else this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
  }
}

// ---------------------------------------------------------------------------
// Stock de la venta: el simple sale de sí mismo; el combo y el preparado, de la receta
// ---------------------------------------------------------------------------

interface LineaSalida {
  productoId: string;
  nombre: string;
  cantidad: Prisma.Decimal;
  costo: Prisma.Decimal;
  /** Saldo leído al armar la línea, para el mensaje si no alcanza */
  stockVisible: Prisma.Decimal;
}

async function lineasDeSalida(
  op: OperacionesCuenta,
  producto: ProductoVentaFila,
  cantidad: Prisma.Decimal,
  visitados: Set<string>,
): Promise<LineaSalida[]> {
  if (visitados.has(producto.id)) {
    throw new ErrorNegocio('RECETA_CICLICA', 'La receta del producto se referencia a sí misma.', HttpStatus.CONFLICT);
  }
  if (producto.tipo === 'COMBO' || producto.tipo === 'PREPARADO') {
    const siguientes = new Set(visitados);
    siguientes.add(producto.id);
    const lineas: LineaSalida[] = [];
    for (const fila of producto.componentes) {
      const cant = cantidad.mul(fila.cantidad);
      const hijo = fila.componente;
      if (hijo.tipo === 'COMBO' || hijo.tipo === 'PREPARADO') {
        const completo = await op.buscarProducto(hijo.id);
        if (!completo) throw new NoEncontrado('El componente');
        lineas.push(...(await lineasDeSalida(op, completo, cant, siguientes)));
      } else if (hijo.controla_stock) {
        lineas.push({
          productoId: hijo.id,
          nombre: hijo.nombre,
          cantidad: cant,
          costo: hijo.costo_promedio,
          stockVisible: hijo.stock_actual,
        });
      }
    }
    return lineas;
  }
  if (!producto.controla_stock) return [];
  return [
    {
      productoId: producto.id,
      nombre: producto.nombre,
      cantidad,
      costo: producto.costo_promedio,
      stockVisible: producto.stock_actual,
    },
  ];
}

/** Une el mismo insumo si la receta lo pide por dos caminos, para descontarlo de una sola vez. */
function agruparLineas(lineas: LineaSalida[]): LineaSalida[] {
  const mapa = new Map<string, LineaSalida>();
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

function costoDeLineas(lineas: { linea: LineaSalida }[], cantidad: Prisma.Decimal): Prisma.Decimal {
  const total = lineas.reduce((suma, d) => suma.plus(d.linea.costo.mul(d.linea.cantidad)), new Prisma.Decimal(0));
  return total.div(cantidad).toDecimalPlaces(4);
}

// ---------------------------------------------------------------------------
// Reglas comunes del flujo de mesa (las usan también las partidas y los cobros)
// ---------------------------------------------------------------------------

/** Totales de la cuenta en este instante: ítems activos más el tiempo que sigue corriendo. */
export function calcularCuenta(cuenta: CuentaFila, ahora: Date): CuentaCalculada {
  const cero = new Prisma.Decimal(0);
  const conItemTiempo = new Set(cuenta.items.filter((i) => i.tipo === 'TIEMPO').map((i) => i.sesion_mesa_id));

  const enCurso = cuenta.sesiones_mesa
    .filter((s) => (s.estado === 'EN_JUEGO' || s.estado === 'PAUSADA') && !conItemTiempo.has(s.id))
    .map((sesion): PartidaCalculada => {
      const calculo = calcularCobroTiempo({
        inicio: sesion.inicia_en,
        fin: ahora,
        pausas: sesion.pausas.map((p) => ({ inicio: p.inicia_en, fin: p.termina_en })),
        modalidad: sesion.modalidad,
        minutosContratados: sesion.minutos_contratados,
        tarifa: normalizarTarifaAplicada(sesion.tarifa_aplicada, cuenta.sucursal.zona_horaria),
      });
      return { sesion, calculo, monto: new Prisma.Decimal(calculo.monto.toFixed(2)) };
    });

  let tiempo = enCurso.reduce((suma, p) => suma.plus(p.monto), cero);
  let consumo = cero;
  for (const item of cuenta.items) {
    if (item.tipo === 'TIEMPO') tiempo = tiempo.plus(item.subtotal);
    else consumo = consumo.plus(item.subtotal);
  }

  const subtotal = tiempo.plus(consumo);
  const total = Prisma.Decimal.max(cero, subtotal.minus(cuenta.descuento_total));
  const pagado = cuenta.total_pagado;
  return {
    enCurso,
    tiempo,
    consumo,
    descuento: cuenta.descuento_total,
    subtotal,
    total,
    pagado,
    saldo: Prisma.Decimal.max(cero, total.minus(pagado)),
  };
}

export function aPagoDetalle(p: CuentaFila['pagos'][number]): PagoCuentaDetalle {
  return {
    id: p.id,
    metodo: { codigo: p.metodo_pago.codigo, nombre: p.metodo_pago.nombre },
    monto: Number(p.monto),
    montoRecibido: p.monto_recibido == null ? null : Number(p.monto_recibido),
    cambio: Number(p.cambio),
    estado: p.estado,
    referencia: p.referencia,
    fecha: p.fecha.toISOString(),
  };
}

export function aDetalleCuenta(cuenta: CuentaFila, ahora: Date): DetalleCuenta {
  const c = calcularCuenta(cuenta, ahora);
  const calculos = new Map(c.enCurso.map((p) => [p.sesion.id, p]));

  return {
    id: cuenta.id,
    numero: cuenta.numero,
    estado: cuenta.estado,
    origen: cuenta.origen,
    mesa: cuenta.mesa,
    abiertaEn: cuenta.abierta_en.toISOString(),
    cerradaEn: cuenta.cerrada_en?.toISOString() ?? null,
    ahoraServidor: ahora.toISOString(),
    items: cuenta.items.map((i) => ({
      id: i.id,
      tipo: i.tipo,
      productoId: i.producto_id,
      descripcion: i.descripcion,
      cantidad: Number(i.cantidad),
      precioUnitario: Number(i.precio_unitario),
      subtotal: Number(i.subtotal),
      descuento: Number(i.descuento),
      agregadoEn: i.agregado_en.toISOString(),
      estadoBarra: i.estado_barra,
    })),
    partidas: cuenta.sesiones_mesa.map((s) => {
      const enCurso = calculos.get(s.id);
      const jugados = enCurso?.calculo.minutosJugados ?? s.minutos_jugados ?? 0;
      return {
        sesionId: s.id,
        estado: s.estado,
        modalidad: s.modalidad,
        minutosContratados: s.minutos_contratados,
        jugadores: s.jugadores,
        iniciaEn: s.inicia_en.toISOString(),
        minutosJugados: jugados,
        minutosCobrados: enCurso?.calculo.minutosCobrados ?? s.minutos_cobrados ?? 0,
        monto: enCurso?.calculo.monto ?? Number(s.monto_tiempo ?? 0),
        minutosExcedidos:
          enCurso?.calculo.minutosExcedidos ??
          (s.minutos_contratados ? Math.max(0, jugados - s.minutos_contratados) : 0),
      };
    }),
    pagos: cuenta.pagos.map(aPagoDetalle),
    descuentos: descuentosVigentes(cuenta).map((d) => ({
      id: d.id,
      itemId: d.item_id,
      tipo: d.tipo,
      valor: Number(d.valor),
      monto: Number(d.monto),
      motivo: d.motivo,
      fecha: d.fecha.toISOString(),
    })),
    cliente: cuenta.cliente,
    cuentaOrigenNumero: cuenta.cuenta_origen?.numero ?? null,
    totales: {
      tiempo: Number(c.tiempo),
      consumo: Number(c.consumo),
      descuento: Number(c.descuento),
      total: Number(c.total),
      pagado: Number(c.pagado),
      saldo: Number(c.saldo),
    },
  };
}

/** Descuentos que siguen contando: los de la cuenta y los de ítems que no se anularon. */
export function descuentosVigentes(cuenta: CuentaFila): CuentaFila['descuentos'] {
  const activos = new Set(cuenta.items.map((i) => i.id));
  return cuenta.descuentos.filter((d) => d.item_id === null || activos.has(d.item_id));
}

/** Guarda en la cuenta los totales de sus ítems activos (el tiempo en curso se suma al cobrar). */
async function recalcularTotales(op: OperacionesCuenta, cuentaId: string): Promise<CuentaFila> {
  const cuenta = await op.leerCuenta(cuentaId);
  if (!cuenta) throw new NoEncontrado('La cuenta');
  const cero = new Prisma.Decimal(0);
  const subtotal = cuenta.items.reduce((suma, i) => suma.plus(i.subtotal), cero);
  // Lo descontado a los ítems vive en cada ítem; lo de la cuenta, en sus registros de descuento
  const descuentoTotal = cuenta.descuentos
    .filter((d) => d.item_id === null)
    .reduce((suma, d) => suma.plus(d.monto), cuenta.items.reduce((suma, i) => suma.plus(i.descuento), cero));
  const total = Prisma.Decimal.max(cero, subtotal.minus(descuentoTotal));
  const saldo = Prisma.Decimal.max(cero, total.minus(cuenta.total_pagado));
  await op.actualizarCuenta(cuentaId, { subtotal, descuento_total: descuentoTotal, total, saldo });
  return { ...cuenta, subtotal, descuento_total: descuentoTotal, total, saldo };
}

type ItemPartible = CuentaFila['items'][number];

/**
 * Parte un ítem al dividir la cuenta. La base no deja editar ítems (se anulan y se agregan
 * otros), así que el original se anula devolviendo su stock y se vuelve a vender en dos
 * ítems nuevos: lo que se mueve (cuenta nueva) y lo que queda (cuenta original). Cada ítem
 * nuevo lleva sus propias salidas del kardex, para que anularlo después devuelva lo justo.
 * El stock neto no cambia.
 */
async function partirItem(
  op: OperacionesCuenta,
  ctx: ContextoSolicitud,
  item: ItemPartible,
  cuentaOrigenId: string,
  cuentaNuevaId: string,
  numeroNueva: number,
  mover: Prisma.Decimal,
  ahora: Date,
): Promise<void> {
  const salidas = await op.salidasDeItem(item.id);
  await retirarItem(op, ctx, item.id, `División: pasa a la cuenta N.º ${numeroNueva}`, ahora);

  const queda = item.cantidad.minus(mover);
  const { nuevo, restante } = subtotalesDivision(item, mover);
  const partes = [
    { cuentaId: cuentaNuevaId, cantidad: mover, subtotal: nuevo },
    { cuentaId: cuentaOrigenId, cantidad: queda, subtotal: restante },
  ].filter((p) => p.cantidad.gt(0));

  // Reparte cada salida en proporción; la última parte se lleva el resto para no perder milésimas.
  const pendientes = salidas.map((s) => s.cantidad.neg());
  for (const [i, parte] of partes.entries()) {
    const creado = await op.crearItem({
      cuenta_id: parte.cuentaId,
      tipo: item.tipo,
      producto_id: item.producto_id,
      descripcion: item.descripcion,
      cantidad: parte.cantidad,
      precio_unitario: item.precio_unitario,
      costo_unitario: item.costo_unitario,
      subtotal: parte.subtotal,
      agregado_por_id: item.agregado_por_id,
      agregado_en: item.agregado_en,
      ...estadoBarraAlDividir(item),
    });
    const ultima = i === partes.length - 1;
    for (const [j, salida] of salidas.entries()) {
      const total = salida.cantidad.neg();
      const cantidad = ultima
        ? pendientes[j]!
        : total.mul(parte.cantidad).div(item.cantidad).toDecimalPlaces(3);
      pendientes[j] = pendientes[j]!.minus(cantidad);
      if (cantidad.lte(0)) continue;
      const saldo = await op.descontarStock(salida.producto_id, cantidad);
      if (!saldo) throw new ErrorNegocio('SIN_STOCK', 'El stock cambió durante la división. Intenta de nuevo.', HttpStatus.CONFLICT);
      await op.crearMovimientoInventario({
        producto_id: salida.producto_id,
        tipo: 'VENTA',
        cantidad: cantidad.neg(),
        costo_unitario: salida.costo_unitario,
        saldo_resultante: saldo,
        referencia_tipo: 'item_cuenta',
        referencia_id: creado.id,
        motivo: 'División de cuenta',
        usuario_id: ctx.usuarioId,
        fecha: ahora,
      });
    }
  }
}

/** Anula un ítem activo y devuelve al stock lo que salió. */
async function retirarItem(
  op: OperacionesCuenta,
  ctx: ContextoSolicitud,
  itemId: string,
  motivo: string,
  ahora: Date,
): Promise<void> {
  const anulado = await op.anularItem(itemId, { usuarioId: ctx.usuarioId, fecha: ahora, motivo });
  if (!anulado) throw new NoEncontrado('El ítem activo');

  // Se devuelve lo que salió, según el kardex: un combo pudo mover varios componentes
  // y la configuración del producto pudo cambiar desde la venta.
  const salidas = await op.salidasDeItem(itemId);
  for (const salida of salidas) {
    const cantidad = salida.cantidad.neg();
    const saldo = await op.devolverStock(salida.producto_id, cantidad);
    await op.crearMovimientoInventario({
      producto_id: salida.producto_id,
      tipo: 'ANULACION_VENTA',
      cantidad,
      costo_unitario: salida.costo_unitario,
      saldo_resultante: saldo,
      referencia_tipo: 'item_cuenta',
      referencia_id: itemId,
      motivo: motivo.slice(0, 200),
      usuario_id: ctx.usuarioId,
      fecha: ahora,
    });
  }
}

export function textoMonto(monto: number | Prisma.Decimal): string {
  return `Bs ${Number(monto).toFixed(2).replace('.', ',')}`;
}

export function exigirCuentaAbierta(cuenta: CuentaFila | null): CuentaFila {
  if (!cuenta) throw new NoEncontrado('La cuenta');
  if (cuenta.estado !== 'ABIERTA') {
    throw new ErrorNegocio('CUENTA_CERRADA', 'La cuenta ya fue cobrada o anulada.', HttpStatus.CONFLICT);
  }
  return cuenta;
}

export function exigirMesaActiva(mesa: { estado_fisico: string }): void {
  if (mesa.estado_fisico !== 'ACTIVA') {
    throw new ErrorNegocio('MESA_FUERA_DE_SERVICIO', 'Esta mesa está fuera de servicio.', HttpStatus.CONFLICT);
  }
}

export async function exigirMesaLibre(op: OperacionesCuenta, mesa: { id: string }): Promise<void> {
  const ocupacion = await op.ocupacionMesa(mesa.id);
  if (ocupacion.cuentaAbierta || ocupacion.partidaEnCurso) throw errorMesaOcupada();
}

/**
 * Resuelve la reserva a cumplir al abrir una mesa: si se pasó `reservaId`, exige que pertenezca
 * a esa mesa y esté vigente; si no, toma la reserva vigente dentro de la ventana de 60 minutos.
 */
export async function resolverReservaParaAbrir(
  op: OperacionesCuenta,
  mesaId: string,
  reservaId: string | null | undefined,
  ahora: Date,
): Promise<ReservaParaAbrirFila | null> {
  const reserva = await op.buscarReservaParaAbrir(mesaId, reservaId, ahora);
  if (reservaId) {
    if (!reserva) throw new NoEncontrado('La reserva');
    if (reserva.estado !== 'PENDIENTE' && reserva.estado !== 'CONFIRMADA') {
      throw new ErrorNegocio(
        'RESERVA_NO_VIGENTE',
        'La reserva ya fue cumplida, cancelada o marcada como no asistió.',
        HttpStatus.CONFLICT,
      );
    }
    return reserva;
  }
  if (!reserva || (reserva.estado !== 'PENDIENTE' && reserva.estado !== 'CONFIRMADA')) return null;
  return reserva;
}

export async function exigirTurnoAbierto(
  op: OperacionesCuenta,
  usuarioId: string,
): Promise<{ id: string; jornada_id: string }> {
  const turno = await op.turnoAbierto(usuarioId);
  if (turno) return turno;
  if (!(await op.hayJornadaAbierta())) {
    throw new ErrorNegocio(
      'SIN_JORNADA',
      'No hay una jornada abierta en esta sucursal. Ábrela en Caja antes de continuar.',
      HttpStatus.CONFLICT,
    );
  }
  throw new ErrorNegocio(
    'SIN_TURNO',
    'No hay un turno de caja abierto. Abre un turno en Caja antes de continuar.',
    HttpStatus.CONFLICT,
  );
}

export function errorMesaOcupada(): ErrorNegocio {
  return new ErrorNegocio('MESA_OCUPADA', 'La mesa ya está ocupada.', HttpStatus.CONFLICT);
}

/** Violación de un índice único (otro dispositivo llegó primero). */
export function esDuplicado(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}

function aPorCobrar(c: PorCobrarFila): CuentaPorCobrar {
  const mesaNombre = c.mesa?.nombre ?? c.sesiones_mesa[0]?.mesa.nombre ?? null;
  return {
    id: c.id,
    numero: c.numero,
    origen: c.origen,
    mesa: mesaNombre,
    mesaId: c.mesa_id,
    saldo: Number(c.saldo),
    abiertaEn: c.abierta_en.toISOString(),
    nota: c.observacion,
    cuentaOrigenNumero: c.cuenta_origen?.numero ?? null,
  };
}

function huellaVenta(d: CrearVentaMostrador): string {
  const contenido = [d.items.map((i) => [i.productoId, i.cantidad]), d.clienteId ?? null, d.nota ?? null];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}

function huellaDivision(cuentaId: string, d: DividirCuenta): string {
  const contenido = [
    cuentaId,
    d.items.map((i) => [i.itemId, i.cantidad]),
    d.clienteId ?? null,
  ];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}

function subtotalesDivision(
  item: { cantidad: Prisma.Decimal; precio_unitario: Prisma.Decimal; subtotal: Prisma.Decimal },
  mover: Prisma.Decimal,
): { nuevo: Prisma.Decimal; restante: Prisma.Decimal } {
  const nuevo = item.precio_unitario.mul(mover).toDecimalPlaces(2);
  return { nuevo, restante: item.subtotal.minus(nuevo) };
}

/** La mesa u origen debe seguir con consumo o tiempo por cobrar. */
function exigirConsumoRestanteTrasDivision(
  cuenta: CuentaFila,
  movimientos: Map<string, Prisma.Decimal>,
  ahora: Date,
): void {
  const cero = new Prisma.Decimal(0);
  let consumoRestante = cero;
  for (const item of cuenta.items) {
    if (item.tipo !== 'PRODUCTO' && item.tipo !== 'SERVICIO') continue;
    const mover = movimientos.get(item.id);
    if (mover === undefined) {
      consumoRestante = consumoRestante.plus(item.subtotal);
      continue;
    }
    if (mover.lt(item.cantidad)) {
      consumoRestante = consumoRestante.plus(subtotalesDivision(item, mover).restante);
    }
  }
  const tiempo = calcularCuenta(cuenta, ahora).tiempo;
  if (consumoRestante.lte(0) && tiempo.lte(0)) {
    throw new ErrorNegocio(
      'DIVISION_VACIA',
      'La mesa debe quedar con consumo o tiempo por cobrar.',
      HttpStatus.BAD_REQUEST,
    );
  }
}
