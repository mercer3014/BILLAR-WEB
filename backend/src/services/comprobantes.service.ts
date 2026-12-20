import { HttpStatus, Injectable } from '@nestjs/common';
import type { ContenidoTicket, TicketCobro, TicketReciente } from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { ComprobantesModel, type TicketFila } from '../models/comprobantes.model.js';
import type { CuentaFila, EmisorTicket } from '../models/cuentas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { urlImagenProducto } from '../utils/url-archivo.js';
import { BitacoraService } from './bitacora.service.js';
import { descuentosVigentes } from './cuentas.service.js';

/** CAPA SERVICE: impresión y reimpresión del ticket de cobro. */
@Injectable()
export class ComprobantesService {
  constructor(
    private readonly comprobantes: ComprobantesModel,
    private readonly bitacora: BitacoraService,
  ) {}

  /** Primera copia, la que se entrega al cobrar. Las siguientes son reimpresiones. */
  async imprimir(ctx: ContextoSolicitud, cuentaId: string): Promise<TicketCobro> {
    const ticket = await this.buscar(ctx, cuentaId);
    if (!(await this.comprobantes.marcarImpreso(ctx.sucursalId, ticket.id, true))) {
      throw new ErrorNegocio(
        'TICKET_YA_IMPRESO',
        'Este ticket ya se imprimió. Otra copia la saca quien puede reimprimir comprobantes.',
        HttpStatus.CONFLICT,
      );
    }
    return this.entregar(ctx, ticket, 'imprimir_ticket');
  }

  async reimprimir(ctx: ContextoSolicitud, cuentaId: string): Promise<TicketCobro> {
    const ticket = await this.buscar(ctx, cuentaId);
    await this.comprobantes.marcarImpreso(ctx.sucursalId, ticket.id, false);
    return this.entregar(ctx, ticket, 'reimprimir_ticket');
  }

  async recientes(ctx: ContextoSolicitud): Promise<TicketReciente[]> {
    const filas = await this.comprobantes.recientes(ctx.sucursalId);
    return filas.map((f) => ({
      cuentaId: f.cuenta_id,
      cuentaNumero: f.cuenta.numero,
      numero: f.numero,
      mesa: (f.contenido as unknown as ContenidoTicket).mesa,
      total: Number(f.total),
      emitidoEn: f.emitido_en.toISOString(),
      vecesImpreso: f.veces_impreso,
    }));
  }

  private async buscar(ctx: ContextoSolicitud, cuentaId: string): Promise<TicketFila> {
    const ticket = await this.comprobantes.ticketDeCuenta(ctx.sucursalId, cuentaId);
    if (!ticket) throw new NoEncontrado('El ticket de esta cuenta');
    return ticket;
  }

  private async entregar(
    ctx: ContextoSolicitud,
    ticket: TicketFila,
    accion: 'imprimir_ticket' | 'reimprimir_ticket',
  ): Promise<TicketCobro> {
    const vecesImpreso = ticket.veces_impreso + 1;
    await this.bitacora.registrar(ctx, {
      modulo: 'cuentas', accion, entidad: 'comprobante', entidad_id: ticket.id,
      descripcion: `Ticket N.º ${ticket.numero} · copia ${vecesImpreso}`,
    });
    const [ancho, opciones] = await Promise.all([
      this.comprobantes.anchoPapel(ctx.sucursalId),
      this.comprobantes.opcionesImpresion(ctx.organizacionId, ctx.sucursalId),
    ]);
    const { logo, ...visibles } = opciones;
    return {
      comprobanteId: ticket.id,
      numero: ticket.numero,
      vecesImpreso,
      anchoPapel: ancho === 'MM58' ? 58 : 80,
      opciones: { ...visibles, logoUrl: urlImagenProducto(logo) },
      contenido: ticket.contenido as unknown as ContenidoTicket,
    };
  }
}

/** Contenido del ticket a partir de la cuenta ya cerrada. Se guarda tal cual: reimprimir no recalcula. */
export function armarTicket(
  cuenta: CuentaFila,
  emisor: EmisorTicket,
  cobro: { numeroTicket: number; fecha: Date; cambio: number; fiado: ContenidoTicket['fiado'] },
): ContenidoTicket {
  const nombres = new Map(cuenta.items.map((i) => [i.id, i.descripcion]));

  return {
    ...emisor,
    numeroTicket: cobro.numeroTicket,
    numeroCuenta: cuenta.numero,
    // Una cuenta reabierta ya no está en su mesa: se toma la de su última partida
    mesa: cuenta.mesa?.nombre ?? cuenta.sesiones_mesa.at(-1)?.mesa?.nombre ?? null,
    cliente: cuenta.cliente?.nombre ?? null,
    fecha: cobro.fecha.toISOString(),
    partidas: cuenta.sesiones_mesa
      .filter((s) => s.estado === 'FINALIZADA')
      .map((s) => ({
        modalidad: s.modalidad,
        iniciaEn: s.inicia_en.toISOString(),
        terminaEn: s.termina_en?.toISOString() ?? null,
        minutosJugados: s.minutos_jugados ?? 0,
        minutosCobrados: s.minutos_cobrados ?? 0,
      })),
    items: cuenta.items.map((i) => ({
      descripcion: i.descripcion,
      cantidad: Number(i.cantidad),
      precioUnitario: Number(i.precio_unitario),
      subtotal: Number(i.subtotal),
      descuento: Number(i.descuento),
    })),
    descuentos: descuentosVigentes(cuenta).map((d) => ({
      motivo: d.item_id ? `${nombres.get(d.item_id)}: ${d.motivo}` : d.motivo,
      monto: Number(d.monto),
    })),
    subtotal: Number(cuenta.subtotal),
    descuentoTotal: Number(cuenta.descuento_total),
    total: Number(cuenta.total),
    pagos: cuenta.pagos
      .filter((p) => p.estado === 'CONFIRMADO' || p.estado === 'PENDIENTE')
      .map((p) => ({
        metodo: p.metodo_pago.nombre,
        monto: Number(p.monto),
        recibido: p.monto_recibido == null ? null : Number(p.monto_recibido),
        cambio: Number(p.cambio),
        referencia: p.referencia,
        pendiente: p.estado === 'PENDIENTE',
      })),
    cambio: cobro.cambio,
    fiado: cobro.fiado,
  };
}
