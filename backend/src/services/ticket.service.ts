import { Injectable } from '@nestjs/common';
import type { ConfiguracionTicketDetalle, ConfiguracionTicketVista } from '@taco/shared';
import { NoEncontrado } from '../errors/error-negocio.js';
import { TicketModel, type TicketFila } from '../models/ticket.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { urlImagenProducto } from '../utils/url-archivo.js';
import { BitacoraService } from './bitacora.service.js';

/** CAPA SERVICE: impresión del ticket de cobro. */
@Injectable()
export class TicketService {
  constructor(
    private readonly ticket: TicketModel,
    private readonly bitacora: BitacoraService,
  ) {}

  async obtener(ctx: ContextoSolicitud): Promise<ConfiguracionTicketVista> {
    const [detalle, logo] = await Promise.all([
      this.detalle(ctx),
      this.ticket.logo(ctx.organizacionId, ctx.sucursalId),
    ]);
    return { ...detalle, logoUrl: urlImagenProducto(logo) };
  }

  async guardar(ctx: ContextoSolicitud, d: ConfiguracionTicketDetalle): Promise<ConfiguracionTicketVista> {
    const antes = await this.detalle(ctx);
    const guardado = await this.ticket.guardar(ctx.sucursalId, {
      ancho_papel: d.anchoPapel,
      nombre_negocio: d.nombreNegocio,
      encabezado: d.encabezado ?? null,
      pie: d.pie ?? null,
      mostrar_documento: d.mostrarDocumento,
      abrir_gaveta: d.abrirGaveta,
      imprimir_al_cobrar: d.imprimirAlCobrar,
      nombre_impresora: d.nombreImpresora ?? null,
      mostrar_cliente: d.mostrarCliente,
      mostrar_mesa: d.mostrarMesa,
      mostrar_cajero: d.mostrarCajero,
      mostrar_tiempo: d.mostrarTiempo,
      mostrar_logo: d.mostrarLogo,
    });
    const despues = aDetalle(guardado);
    await this.bitacora.registrar(ctx, {
      modulo: 'ticket',
      accion: 'guardar',
      entidad: 'configuracion_ticket',
      entidad_id: ctx.sucursalId,
      descripcion: despues.nombreNegocio,
      datos_antes: antes as never,
      datos_despues: despues as never,
    });
    const logo = await this.ticket.logo(ctx.organizacionId, ctx.sucursalId);
    return { ...despues, logoUrl: urlImagenProducto(logo) };
  }

  private async detalle(ctx: ContextoSolicitud): Promise<ConfiguracionTicketDetalle> {
    const fila = await this.ticket.buscar(ctx.sucursalId);
    if (fila) return aDetalle(fila);
    const nombre = await this.ticket.nombreSucursal(ctx.organizacionId, ctx.sucursalId);
    if (!nombre) throw new NoEncontrado('La sucursal');
    return valoresPorDefecto(nombre);
  }
}

function aDetalle(f: TicketFila): ConfiguracionTicketDetalle {
  return {
    anchoPapel: f.ancho_papel,
    nombreNegocio: f.nombre_negocio,
    encabezado: f.encabezado,
    pie: f.pie,
    mostrarDocumento: f.mostrar_documento,
    abrirGaveta: f.abrir_gaveta,
    imprimirAlCobrar: f.imprimir_al_cobrar,
    nombreImpresora: f.nombre_impresora,
    mostrarCliente: f.mostrar_cliente,
    mostrarMesa: f.mostrar_mesa,
    mostrarCajero: f.mostrar_cajero,
    mostrarTiempo: f.mostrar_tiempo,
    mostrarLogo: f.mostrar_logo,
  };
}

function valoresPorDefecto(nombreSucursal: string): ConfiguracionTicketDetalle {
  return {
    anchoPapel: 'MM80',
    nombreNegocio: nombreSucursal,
    encabezado: null,
    pie: null,
    mostrarDocumento: true,
    abrirGaveta: true,
    imprimirAlCobrar: true,
    nombreImpresora: null,
    mostrarCliente: true,
    mostrarMesa: true,
    mostrarCajero: true,
    mostrarTiempo: true,
    mostrarLogo: true,
  };
}
