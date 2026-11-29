import { Injectable } from '@nestjs/common';
import { EVENTOS_SALON, type ActualizarMesa, type CrearMesa, type OrdenarMesas } from '@taco/shared';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { ConflictoVersion, ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { BitacoraService } from './bitacora.service.js';
import { MesasModel, type MesaFila } from '../models/mesas.model.js';

/**
 * CAPA SERVICE: reglas de negocio. Valida, decide, llama al model,
 * registra en bitácora y avisa en tiempo real. No conoce HTTP.
 */
@Injectable()
export class MesasService {
  constructor(
    private readonly mesas: MesasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  listar(ctx: ContextoSolicitud): Promise<MesaFila[]> {
    return this.mesas.listar(ctx.sucursalId);
  }

  async obtener(ctx: ContextoSolicitud, id: string): Promise<MesaFila> {
    const mesa = await this.mesas.buscarPorId(ctx.sucursalId, id);
    if (!mesa) throw new NoEncontrado('La mesa');
    return mesa;
  }

  async crear(ctx: ContextoSolicitud, d: CrearMesa): Promise<MesaFila> {
    if (await this.mesas.existeCodigo(ctx.sucursalId, d.codigo)) {
      throw new ErrorNegocio('CODIGO_DUPLICADO', `Ya existe una mesa con el código ${d.codigo}.`);
    }
    const mesa = await this.mesas.crear({
      ...(d.id ? { id: d.id } : {}),
      sucursal_id: ctx.sucursalId,
      codigo: d.codigo,
      nombre: d.nombre,
      descripcion: d.descripcion ?? null,
      tipo_mesa_id: d.tipoMesaId,
      zona_id: d.zonaId ?? null,
      tarifa_id: d.tarifaId ?? null,
      capacidad: d.capacidad ?? null,
      color_insignia: d.colorInsignia,
      imagen_id: d.imagenId ?? null,
      recorte_imagen: d.recorteImagen ?? undefined,
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'mesas', accion: 'crear', entidad: 'mesa', entidad_id: mesa.id,
      descripcion: `Mesa ${mesa.codigo} · ${mesa.nombre}`, datos_despues: mesa as never,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: mesa.id });
    return mesa;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: ActualizarMesa): Promise<MesaFila> {
    const antes = await this.obtener(ctx, id);
    if (d.codigo && d.codigo !== antes.codigo && (await this.mesas.existeCodigo(ctx.sucursalId, d.codigo, id))) {
      throw new ErrorNegocio('CODIGO_DUPLICADO', `Ya existe una mesa con el código ${d.codigo}.`);
    }
    const despues = await this.mesas.actualizarConVersion(ctx.sucursalId, id, d.version, {
      codigo: d.codigo,
      nombre: d.nombre,
      descripcion: d.descripcion,
      tipo_mesa_id: d.tipoMesaId,
      zona_id: d.zonaId,
      tarifa_id: d.tarifaId,
      capacidad: d.capacidad,
      color_insignia: d.colorInsignia,
      imagen_id: d.imagenId,
      recorte_imagen: d.recorteImagen ?? undefined,
      estado_fisico: d.estadoFisico,
    });
    if (!despues) throw new ConflictoVersion();
    await this.bitacora.registrar(ctx, {
      modulo: 'mesas', accion: 'actualizar', entidad: 'mesa', entidad_id: id,
      datos_antes: antes as never, datos_despues: despues as never,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: id });
    return despues;
  }

  async ordenar(ctx: ContextoSolicitud, d: OrdenarMesas): Promise<void> {
    await this.mesas.ordenar(ctx.sucursalId, d.orden);
    await this.bitacora.registrar(ctx, { modulo: 'mesas', accion: 'ordenar', descripcion: `${d.orden.length} mesas` });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
  }

  /** Solo se elimina una mesa sin historial; si tiene partidas, se desactiva. */
  async eliminar(ctx: ContextoSolicitud, id: string): Promise<void> {
    const mesa = await this.obtener(ctx, id);
    if (await this.mesas.tieneHistorial(id)) {
      throw new ErrorNegocio('MESA_CON_HISTORIAL', 'Esta mesa tiene partidas registradas. Desactívala en lugar de eliminarla.');
    }
    await this.mesas.eliminarLogico(ctx.sucursalId, id);
    await this.bitacora.registrar(ctx, {
      modulo: 'mesas', accion: 'eliminar', entidad: 'mesa', entidad_id: id, datos_antes: mesa as never,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: id });
  }
}
