import { HttpStatus, Injectable } from '@nestjs/common';
import { EVENTOS_BARRA, type ItemBarraLinea, type ListaBarra, type PedidoBarra } from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import type { EstadoBarra } from '../generated/prisma/client.js';
import { BarraModel, type ItemBarraFila } from '../models/barra.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';

const MINUTOS_ENTREGADOS_VISIBLES = 15;
const SEGUNDOS_DESHACER_LISTO = 30;

@Injectable()
export class BarraService {
  constructor(
    private readonly barra: BarraModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async listar(ctx: ContextoSolicitud, ahora: Date = new Date()): Promise<ListaBarra> {
    const desde = new Date(ahora.getTime() - MINUTOS_ENTREGADOS_VISIBLES * 60_000);
    const filas = await this.barra.listarActivos(ctx.sucursalId, desde);
    return { ahoraServidor: ahora.toISOString(), pedidos: agruparPedidos(filas) };
  }

  async marcarListo(ctx: ContextoSolicitud, itemId: string, ahora: Date = new Date()): Promise<void> {
    await this.barra.transaccion(ctx.sucursalId, async (op) => {
      const item = await op.bloquearItem(ctx.sucursalId, itemId);
      if (!item || !item.estado_barra) throw new NoEncontrado('El ítem');
      if (item.estado_barra === 'PENDIENTE') {
        const ok = await op.actualizarEstado(ctx.sucursalId, itemId, {
          estado_barra: 'LISTO',
          listo_en: ahora,
          listo_por_id: ctx.usuarioId,
        });
        if (!ok) throw new NoEncontrado('El ítem');
        return;
      }
      if (item.estado_barra === 'LISTO' && item.listo_en) {
        const ms = ahora.getTime() - item.listo_en.getTime();
        if (ms <= SEGUNDOS_DESHACER_LISTO * 1000) {
          const ok = await op.actualizarEstado(ctx.sucursalId, itemId, {
            estado_barra: 'PENDIENTE',
            listo_en: null,
            listo_por_id: null,
          });
          if (!ok) throw new NoEncontrado('El ítem');
          return;
        }
      }
      throw transicionInvalida();
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'barra',
      accion: 'listo',
      entidad: 'item_cuenta',
      entidad_id: itemId,
      descripcion: 'Cambio de estado en barra',
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_BARRA.cambio, {});
  }

  async marcarEntregado(ctx: ContextoSolicitud, itemId: string, ahora: Date = new Date()): Promise<void> {
    await this.barra.transaccion(ctx.sucursalId, async (op) => {
      const item = await op.bloquearItem(ctx.sucursalId, itemId);
      if (!item?.estado_barra) throw new NoEncontrado('El ítem');
      if (item.estado_barra !== 'LISTO') throw transicionInvalida();
      const ok = await op.actualizarEstado(ctx.sucursalId, itemId, {
        estado_barra: 'ENTREGADO',
        entregado_en: ahora,
      });
      if (!ok) throw new NoEncontrado('El ítem');
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'barra',
      accion: 'entregado',
      entidad: 'item_cuenta',
      entidad_id: itemId,
      descripcion: 'Ítem entregado desde barra',
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_BARRA.cambio, {});
  }

  async marcarCuentaLista(ctx: ContextoSolicitud, cuentaId: string, ahora: Date = new Date()): Promise<void> {
    const ids = await this.barra.transaccion(ctx.sucursalId, async (op) => {
      const pendientes = await op.pendientesDeCuenta(ctx.sucursalId, cuentaId);
      for (const id of pendientes) {
        const ok = await op.actualizarEstado(ctx.sucursalId, id, {
          estado_barra: 'LISTO',
          listo_en: ahora,
          listo_por_id: ctx.usuarioId,
        });
        if (!ok) throw new NoEncontrado('El ítem');
      }
      return pendientes;
    });
    if (ids.length === 0) throw new ErrorNegocio('SIN_PENDIENTES', 'No hay ítems pendientes en ese pedido.', HttpStatus.BAD_REQUEST);
    await this.bitacora.registrar(ctx, {
      modulo: 'barra',
      accion: 'todo_listo',
      entidad: 'cuenta',
      entidad_id: cuentaId,
      descripcion: `${ids.length} ítem(s) listos`,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_BARRA.cambio, {});
  }
}

function transicionInvalida(): never {
  throw new ErrorNegocio('TRANSICION_BARRA', 'Ese cambio de estado no es válido.', HttpStatus.BAD_REQUEST);
}

function agruparPedidos(filas: ItemBarraFila[]): PedidoBarra[] {
  const mapa = new Map<string, PedidoBarra>();
  for (const f of filas) {
    const clave = f.cuenta_id;
    let pedido = mapa.get(clave);
    if (!pedido) {
      pedido = {
        cuentaId: f.cuenta.id,
        destino: etiquetaDestino(f.cuenta),
        nota: f.cuenta.observacion,
        pedidoEn: f.agregado_en.toISOString(),
        cargadoPor: nombrePersona(f.agregado_por.persona),
        items: [],
      };
      mapa.set(clave, pedido);
    }
    const linea: ItemBarraLinea = {
      id: f.id,
      productoId: f.producto_id,
      descripcion: f.descripcion,
      cantidad: Number(f.cantidad),
      estado: f.estado_barra as ItemBarraLinea['estado'],
      imagenUrl: f.producto?.imagen?.ruta ?? null,
      pedidoEn: f.agregado_en.toISOString(),
      listoEn: f.listo_en?.toISOString() ?? null,
      entregadoEn: f.entregado_en?.toISOString() ?? null,
    };
    pedido.items.push(linea);
    if (linea.pedidoEn < pedido.pedidoEn) pedido.pedidoEn = linea.pedidoEn;
  }
  return [...mapa.values()].sort((a, b) => a.pedidoEn.localeCompare(b.pedidoEn));
}

function etiquetaDestino(cuenta: ItemBarraFila['cuenta']): string {
  if (cuenta.mesa) return cuenta.mesa.nombre;
  return `Mostrador N.º ${cuenta.numero}`;
}

function nombrePersona(persona: { nombres: string; apellidos: string | null }): string {
  return [persona.nombres, persona.apellidos].filter(Boolean).join(' ');
}

export type { EstadoBarra };