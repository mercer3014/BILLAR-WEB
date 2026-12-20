import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_SALON,
  type ActualizarTipoMesa,
  type ActualizarZona,
  type CrearTipoMesa,
  type CrearZona,
  type OrdenarZonas,
  type TipoMesaDetalle,
  type TipoMesaOpcion,
  type ZonaDetalle,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { ZonasModel, type TipoMesaGestionFila, type ZonaFila } from '../models/zonas.model.js';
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

  /** Catálogo completo para administrarlo (activos e inactivos). */
  async tiposMesaGestion(ctx: ContextoSolicitud): Promise<TipoMesaDetalle[]> {
    return (await this.zonas.listarTiposGestion(ctx.organizacionId)).map(aTipoDetalle);
  }

  /** Los tipos se comparten entre sucursales: solo el propietario los cambia. */
  async crearTipoMesa(ctx: ContextoSolicitud, d: CrearTipoMesa): Promise<TipoMesaDetalle> {
    exigirPropietario(ctx);
    const todos = await this.zonas.listarTiposGestion(ctx.organizacionId);
    exigirNombreTipoLibre(todos, d.nombre);
    const codigo = codigoLibre(d.nombre, new Set(todos.map((t) => t.codigo)));
    const tipo = aTipoDetalle(await this.zonas.crearTipo(ctx.organizacionId, codigo, d.nombre, d.cobraTiempo));
    await this.registrarTipo(ctx, 'crear', tipo, undefined);
    return tipo;
  }

  async actualizarTipoMesa(ctx: ContextoSolicitud, id: string, d: ActualizarTipoMesa): Promise<TipoMesaDetalle> {
    exigirPropietario(ctx);
    const fila = await this.zonas.buscarTipo(ctx.organizacionId, id);
    if (!fila) throw new NoEncontrado('El tipo de mesa');
    const antes = aTipoDetalle(fila);

    if (d.nombre !== undefined && d.nombre !== antes.nombre) {
      exigirNombreTipoLibre(await this.zonas.listarTiposGestion(ctx.organizacionId), d.nombre, id);
    }
    // Cambiar si cobra tiempo con mesas ocupadas dejaría partidas y cuentas a medias
    if (d.cobraTiempo !== undefined && d.cobraTiempo !== antes.cobraTiempo) {
      if ((await this.zonas.contarMesasEnUso(ctx.organizacionId, id)) > 0) {
        throw new ErrorNegocio(
          'TIPO_EN_USO',
          'Hay mesas de este tipo ocupadas ahora. Cambia si cobra tiempo cuando todas estén libres.',
          HttpStatus.CONFLICT,
        );
      }
    }

    await this.zonas.actualizarTipo(ctx.organizacionId, id, {
      nombre: d.nombre,
      cobra_tiempo: d.cobraTiempo,
      estado: d.estado,
    });
    const actualizado = await this.zonas.buscarTipo(ctx.organizacionId, id);
    if (!actualizado) throw new NoEncontrado('El tipo de mesa');
    const despues = aTipoDetalle(actualizado);
    await this.registrarTipo(ctx, 'actualizar', despues, antes);
    return despues;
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

  private async registrarTipo(
    ctx: ContextoSolicitud,
    accion: string,
    despues: TipoMesaDetalle,
    antes: TipoMesaDetalle | undefined,
  ): Promise<void> {
    await this.bitacora.registrar(ctx, {
      modulo: 'mesas',
      accion,
      entidad: 'tipo_mesa',
      entidad_id: despues.id,
      descripcion: `Tipo de mesa ${despues.nombre}`,
      datos_antes: antes ? { ...antes } : null,
      datos_despues: { ...despues },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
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

function exigirPropietario(ctx: ContextoSolicitud): void {
  if (!ctx.esPropietario) {
    throw new ErrorNegocio(
      'SOLO_PROPIETARIO',
      'Los tipos de mesa se comparten entre sucursales: solo el propietario puede cambiarlos.',
      HttpStatus.FORBIDDEN,
    );
  }
}

function exigirNombreTipoLibre(tipos: TipoMesaGestionFila[], nombre: string, excluirId?: string): void {
  const buscado = nombre.toLocaleLowerCase('es');
  if (tipos.some((t) => t.id !== excluirId && t.nombre.toLocaleLowerCase('es') === buscado)) {
    throw new ErrorNegocio('NOMBRE_DUPLICADO', `Ya existe un tipo de mesa llamado ${nombre}.`, HttpStatus.CONFLICT);
  }
}

/** Código interno a partir del nombre («Mesa VIP» → MESA-VIP); si ya existe, se numera. */
export function codigoLibre(nombre: string, usados: Set<string>): string {
  const base =
    nombre
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toUpperCase()
      .replace(/[^0-9A-Z]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'TIPO';
  if (!usados.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const candidato = `${base}-${n}`;
    if (!usados.has(candidato)) return candidato;
  }
  return `${base}-${Date.now().toString(36).toUpperCase()}`.slice(0, 30);
}

function aTipoDetalle(t: TipoMesaGestionFila): TipoMesaDetalle {
  return {
    id: t.id,
    codigo: t.codigo,
    nombre: t.nombre,
    cobraTiempo: t.cobra_tiempo,
    estado: t.estado === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO',
    mesas: t._count.mesas,
  };
}
