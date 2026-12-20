import { HttpStatus, Injectable } from '@nestjs/common';
import { EVENTOS_SALON, tienePermiso, type ActualizarMesa, type CrearMesa, type OrdenarMesas } from '@taco/shared';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { ConflictoVersion, ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import { BitacoraService } from './bitacora.service.js';
import { MesasModel, type MesaFila } from '../models/mesas.model.js';

function exigirPermisoTarifa(ctx: ContextoSolicitud, mensaje: string): void {
  if (!ctx.esPropietario && !tienePermiso(ctx.permisos, 'tarifas.editar')) {
    throw new ErrorNegocio('SIN_PERMISO', mensaje, HttpStatus.FORBIDDEN);
  }
}

/** Referencias a otras tablas que llegan del cliente y hay que comprobar. */
type ReferenciasMesa = Pick<ActualizarMesa, 'zonaId' | 'tarifaId' | 'tipoMesaId' | 'imagenId'>;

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
    // Asignar tarifa es fijar precios: lo mismo que se exige al cambiarla
    if (d.tarifaId) exigirPermisoTarifa(ctx, 'No tienes permiso para asignar una tarifa. Crea la mesa sin tarifa.');
    if (await this.mesas.existeCodigo(ctx.sucursalId, d.codigo)) {
      throw new ErrorNegocio('CODIGO_DUPLICADO', `Ya existe una mesa con el código ${d.codigo}.`);
    }
    await this.validarReferencias(ctx, d);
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

    const cambiaTarifa = d.tarifaId !== undefined && d.tarifaId !== (antes.tarifa?.id ?? null);
    if (cambiaTarifa) exigirPermisoTarifa(ctx, 'No tienes permiso para cambiar la tarifa.');

    if (d.codigo && d.codigo !== antes.codigo && (await this.mesas.existeCodigo(ctx.sucursalId, d.codigo, id))) {
      throw new ErrorNegocio('CODIGO_DUPLICADO', `Ya existe una mesa con el código ${d.codigo}.`);
    }
    await this.validarReferencias(ctx, d);

    const cambios: Prisma.MesaUncheckedUpdateInput = {
      codigo: d.codigo,
      nombre: d.nombre,
      descripcion: d.descripcion,
      tipo_mesa_id: d.tipoMesaId,
      zona_id: d.zonaId,
      tarifa_id: d.tarifaId,
      capacidad: d.capacidad,
      color_insignia: d.colorInsignia,
      imagen_id: d.imagenId,
      // `null` borra el recorte; si el campo no llega, no se toca
      recorte_imagen: d.recorteImagen === null ? Prisma.DbNull : d.recorteImagen,
      estado_fisico: d.estadoFisico,
    };

    const sacaDeServicio =
      d.estadoFisico !== undefined && d.estadoFisico !== 'ACTIVA' && d.estadoFisico !== antes.estado_fisico;
    const despues = sacaDeServicio
      ? await this.actualizarSiEstaLibre(ctx, id, d.version, cambios)
      : await this.mesas.actualizarConVersion(ctx.sucursalId, id, d.version, cambios);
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

  /** Solo se elimina una mesa sin cuenta abierta y sin historial; si tiene partidas, se desactiva. */
  async eliminar(ctx: ContextoSolicitud, id: string): Promise<void> {
    const mesa = await this.obtener(ctx, id);
    await this.mesas.conMesaBloqueada(ctx.sucursalId, id, async (ocupacion, operaciones) => {
      if (ocupacion.cuentaAbierta) throw this.errorCuentaAbierta();
      if (ocupacion.partidaEnCurso) throw this.errorPartidaEnCurso();
      if (ocupacion.tieneHistorial) {
        throw new ErrorNegocio('MESA_CON_HISTORIAL', 'Esta mesa tiene partidas registradas. Desactívala en lugar de eliminarla.');
      }
      await operaciones.eliminarLogico();
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'mesas', accion: 'eliminar', entidad: 'mesa', entidad_id: id, datos_antes: mesa as never,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: id });
  }

  /** Desactivar o poner en mantenimiento oculta la mesa del salón: no puede haber nada pendiente. */
  private async actualizarSiEstaLibre(
    ctx: ContextoSolicitud,
    id: string,
    version: number,
    cambios: Prisma.MesaUncheckedUpdateInput,
  ): Promise<MesaFila | null> {
    const actualizada = await this.mesas.conMesaBloqueada(ctx.sucursalId, id, async (ocupacion, operaciones) => {
      if (ocupacion.partidaEnCurso) throw this.errorPartidaEnCurso();
      if (ocupacion.cuentaAbierta) throw this.errorCuentaAbierta();
      return operaciones.actualizarConVersion(version, cambios);
    });
    return actualizada ? this.mesas.buscarPorId(ctx.sucursalId, id) : null;
  }

  /** Zona y tarifa deben ser de la sucursal; tipo e imagen, de la organización. */
  private async validarReferencias(ctx: ContextoSolicitud, d: ReferenciasMesa): Promise<void> {
    if (d.zonaId && !(await this.mesas.existeZona(ctx.sucursalId, d.zonaId))) {
      throw this.errorReferencia('La zona no existe en esta sucursal.');
    }
    if (d.tarifaId && !(await this.mesas.existeTarifa(ctx.sucursalId, d.tarifaId))) {
      throw this.errorReferencia('La tarifa no existe en esta sucursal.');
    }
    if (d.tipoMesaId && !(await this.mesas.existeTipoMesa(ctx.organizacionId, d.tipoMesaId))) {
      throw this.errorReferencia('El tipo de mesa no existe o está desactivado.');
    }
    if (d.imagenId && !(await this.mesas.existeImagen(ctx.organizacionId, d.imagenId))) {
      throw this.errorReferencia('La imagen no existe.');
    }
  }

  private errorReferencia(mensaje: string): ErrorNegocio {
    return new ErrorNegocio('REFERENCIA_INVALIDA', mensaje, HttpStatus.UNPROCESSABLE_ENTITY);
  }

  private errorCuentaAbierta(): ErrorNegocio {
    return new ErrorNegocio(
      'MESA_CON_CUENTA_ABIERTA',
      'Esta mesa tiene una cuenta abierta. Cóbrala o anúlala primero.',
      HttpStatus.CONFLICT,
    );
  }

  private errorPartidaEnCurso(): ErrorNegocio {
    return new ErrorNegocio(
      'MESA_CON_PARTIDA',
      'Esta mesa tiene una partida en curso. Termínala primero.',
      HttpStatus.CONFLICT,
    );
  }
}
