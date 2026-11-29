import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_CAJA,
  EVENTOS_SALON,
  type PagoPorVerificar,
  type RechazarPago,
  type ResultadoVerificacionPago,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import { CuentasModel, type CuentaFila, type OperacionesCuenta } from '../models/cuentas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import { textoMonto } from './cuentas.service.js';

type Decision = { estado: 'CONFIRMADO' } | { estado: 'RECHAZADO'; motivo: string };

/**
 * CAPA SERVICE: verificación de los pagos que no son efectivo (QR, tarjeta, transferencia).
 * Nacen PENDIENTE; aquí se confirman o se rechazan. El efectivo de la caja no cambia.
 */
@Injectable()
export class PagosService {
  constructor(
    private readonly cuentas: CuentasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async pendientes(ctx: ContextoSolicitud): Promise<PagoPorVerificar[]> {
    const filas = await this.cuentas.pagosPendientes(ctx.sucursalId);
    return filas.map((p) => ({
      id: p.id,
      cuentaId: p.cuenta_id,
      cuentaNumero: p.cuenta.numero,
      mesa: p.cuenta.mesa?.nombre ?? null,
      metodo: p.metodo_pago.nombre,
      monto: Number(p.monto),
      referencia: p.referencia,
      fecha: p.fecha.toISOString(),
      turnoNumero: p.turno.numero,
      registradoPor: [p.registrado_por.persona.nombres, p.registrado_por.persona.apellidos].filter(Boolean).join(' '),
    }));
  }

  confirmar(ctx: ContextoSolicitud, pagoId: string, ahora: Date = new Date()): Promise<ResultadoVerificacionPago> {
    return this.resolver(ctx, pagoId, { estado: 'CONFIRMADO' }, ahora);
  }

  /** La cuenta vuelve a tener saldo y se puede cobrar con otro método. */
  rechazar(
    ctx: ContextoSolicitud,
    pagoId: string,
    d: RechazarPago,
    ahora: Date = new Date(),
  ): Promise<ResultadoVerificacionPago> {
    return this.resolver(ctx, pagoId, { estado: 'RECHAZADO', motivo: d.motivo }, ahora);
  }

  private async resolver(
    ctx: ContextoSolicitud,
    pagoId: string,
    decision: Decision,
    ahora: Date,
  ): Promise<ResultadoVerificacionPago> {
    const r = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
      const pago = await op.buscarPago(pagoId);
      if (!pago) throw new NoEncontrado('El pago');
      // La cuenta primero, igual que al cobrar: así dos operaciones sobre ella van una tras otra
      const cuenta = await op.bloquearCuenta(pago.cuenta_id);
      if (!cuenta) throw new NoEncontrado('La cuenta');

      const cambiado = await op.resolverPago(
        pagoId,
        decision.estado === 'CONFIRMADO'
          ? { estado: 'CONFIRMADO', confirmado_por_id: ctx.usuarioId, confirmado_en: ahora }
          : { estado: 'RECHAZADO', anulado_por_id: ctx.usuarioId, anulado_en: ahora, motivo_anulacion: decision.motivo },
      );
      if (!cambiado) {
        throw new ErrorNegocio('PAGO_YA_VERIFICADO', 'Este pago ya fue confirmado o rechazado.', HttpStatus.CONFLICT);
      }

      const despues =
        decision.estado === 'RECHAZADO'
          ? await devolverSaldo(op, cuenta, pago.monto, pago.metodo_pago.nombre, ahora)
          : { estadoCuenta: cuenta.estado, saldo: cuenta.saldo };
      return { pago, cuenta, ...despues };
    });

    const rechazo = decision.estado === 'RECHAZADO';
    await this.bitacora.registrar(ctx, {
      modulo: 'caja', accion: rechazo ? 'rechazar_pago' : 'confirmar_pago', entidad: 'pago', entidad_id: pagoId,
      descripcion:
        `${r.pago.metodo_pago.nombre} ${textoMonto(r.pago.monto)} · cuenta N.º ${r.cuenta.numero}` +
        (rechazo ? ` · ${decision.motivo}` : ''),
      datos_antes: { estado: 'PENDIENTE', estadoCuenta: r.cuenta.estado, saldo: r.cuenta.saldo.toFixed(2) },
      datos_despues: { estado: decision.estado, estadoCuenta: r.estadoCuenta, saldo: r.saldo.toFixed(2) },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});

    return {
      pagoId,
      estado: decision.estado,
      cuentaId: r.cuenta.id,
      cuentaNumero: r.cuenta.numero,
      estadoCuenta: r.estadoCuenta,
      saldo: Number(r.saldo),
    };
  }
}

/**
 * El pago rechazado deja de contar. Una cuenta cobrada se reabre **sin mesa**: la base solo admite
 * una cuenta abierta por mesa y la mesa ya pudo ocuparse otra vez. Una fiada sigue fiada, debiendo más.
 */
async function devolverSaldo(
  op: OperacionesCuenta,
  cuenta: CuentaFila,
  monto: Prisma.Decimal,
  metodo: string,
  ahora: Date,
): Promise<{ estadoCuenta: CuentaFila['estado']; saldo: Prisma.Decimal }> {
  const pagado = Prisma.Decimal.max(0, cuenta.total_pagado.minus(monto));
  const saldo = Prisma.Decimal.max(0, cuenta.total.minus(pagado));

  if (cuenta.estado !== 'COBRADA') {
    await op.actualizarCuenta(cuenta.id, { total_pagado: pagado, saldo });
    return { estadoCuenta: cuenta.estado, saldo };
  }

  await op.actualizarCuenta(cuenta.id, {
    estado: 'ABIERTA',
    cerrada_en: null,
    mesa_id: null,
    total_pagado: pagado,
    saldo,
    observacion: `Pago rechazado: ${metodo} ${textoMonto(monto)}${cuenta.mesa ? ` · ${cuenta.mesa.nombre}` : ''}`,
  });
  // El ticket mostraba un pago que no entró: se anula y el próximo cobro emite otro
  await op.anularComprobantes(cuenta.id, ahora);
  return { estadoCuenta: 'ABIERTA', saldo };
}
