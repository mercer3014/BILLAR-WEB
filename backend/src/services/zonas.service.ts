import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_SALON,
  type ActualizarZona,
  type CrearZona,
  type OrdenarZonas,
  type TipoMesaOpcion,
  type ZonaDetalle,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { ZonasModel, type ZonaFila } from '../models/zonas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';

/** CAPA SERVICE: zonas del salón. No se borran: se desactivan cuando ya no tienen mesas. */
@Injectable()
export class ZonasService {
  constructor(
    private readonly zonas: ZonasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async listar(ctx: ContextoSolicitud): Promise<ZonaDetalle[]> {
    return (await this.zonas.listar(ctx.sucursalId)).map(aDetalle);
  }

  async tiposMesa(ctx: ContextoSolicitud): Promise<TipoMesaOpcion[]> {
    const filas = await this.zonas.listarTiposMesa(ctx.organizacionId);
    return filas.map((t) => ({ id: t.id, codigo: t.codigo, nombre: t.nombre, cobraTiempo: t.cobra_tiempo }));
  }

  async crear(ctx: ContextoSolicitud, d: CrearZona): Promise<ZonaDetalle> {
    const todas = await this.zonas.listar(ctx.sucursalId);
    exigirNombreLibre(todas, d.nombre);
    const orden = todas.reduce((mayor, z) => Math.max(mayor, z.orden + 1), 0);
    const zona = aDetalle(await this.zonas.crear(ctx.sucursalId, d.nombre, orden));
    await this.registrar(ctx, 'crear', zona.id, `Zona ${zona.nombre}`, undefined, zona);
    return zona;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: ActualizarZona): Promise<ZonaDetalle> {
    const antes = aDetalle(await this.leer(ctx, id));

    if (d.nombre !== undefined && d.nombre !== antes.nombre) {
      exigirNombreLibre(await this.zonas.listar(ctx.sucursalId), d.nombre, id);
    }
    if (d.estado === 'INACTIVO' && antes.estado !== 'INACTIVO') {
      if (!(await this.zonas.desactivarSiNoTieneMesas(ctx.sucursalId, id))) {
        throw new ErrorNegocio(
          'ZONA_CON_MESAS',
          'Esta zona todavía tiene mesas. Muévelas a otra zona antes de desactivarla.',
          HttpStatus.CONFLICT,
        );
      }
    }
    if (d.estado === 'ACTIVO') await this.zonas.activar(ctx.sucursalId, id);
    if (d.nombre !== undefined) await this.zonas.renombrar(ctx.sucursalId, id, d.nombre);

    const despues = aDetalle(await this.leer(ctx, id));
    await this.registrar(ctx, 'actualizar', id, `Zona ${despues.nombre}`, antes, despues);
    return despues;
  }

  async ordenar(ctx: ContextoSolicitud, d: OrdenarZonas): Promise<void> {
    await this.zonas.ordenar(ctx.sucursalId, d.orden);
    await this.bitacora.registrar(ctx, { modulo: 'zonas', accion: 'ordenar', descripcion: `${d.orden.length} zonas` });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
  }

  private async leer(ctx: ContextoSolicitud, id: string): Promise<ZonaFila> {
    const zona = await this.zonas.buscar(ctx.sucursalId, id);
    if (!zona) throw new NoEncontrado('La zona');
    return zona;
  }

  private async registrar(
    ctx: ContextoSolicitud,
    accion: string,
    id: string,
    descripcion: string,
    antes: ZonaDetalle | undefined,
    despues: ZonaDetalle,
  ): Promise<void> {
    await this.bitacora.registrar(ctx, {
      modulo: 'zonas',
      accion,
      entidad: 'zona',
      entidad_id: id,
      descripcion,
      datos_antes: antes ? { ...antes } : null,
      datos_despues: { ...despues },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
  }
}

function exigirNombreLibre(zonas: ZonaFila[], nombre: string, excluirId?: string): void {
  const buscado = nombre.toLocaleLowerCase('es');
  if (zonas.some((z) => z.id !== excluirId && z.nombre.toLocaleLowerCase('es') === buscado)) {
    throw new ErrorNegocio('NOMBRE_DUPLICADO', `Ya existe una zona llamada ${nombre}.`, HttpStatus.CONFLICT);
  }
}

function aDetalle(z: ZonaFila): ZonaDetalle {
  return { id: z.id, nombre: z.nombre, orden: z.orden, estado: z.estado, mesas: z._count.mesas };
}
