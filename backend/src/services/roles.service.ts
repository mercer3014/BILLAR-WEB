import { HttpStatus, Injectable } from '@nestjs/common';
import { permisosExcedidos, type GuardarRol, type RolDetalle } from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { RolesModel, type PermisoConValor, type RolFila } from '../models/roles.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import { esRolDueno, exigirPermisosDentroDeSolicitante, exigirPuedeGestionarRol, mapaPermisos } from './reglas-roles.js';

/** CAPA SERVICE: roles personalizados y permisos de la organización. */
@Injectable()
export class RolesService {
  constructor(
    private readonly roles: RolesModel,
    private readonly bitacora: BitacoraService,
  ) {}

  async listar(ctx: ContextoSolicitud): Promise<RolDetalle[]> {
    const filas = await this.roles.listar(ctx.organizacionId);
    return filas.filter((r) => this.puedeVerRol(ctx, r)).map(aDetalle);
  }

  async crear(ctx: ContextoSolicitud, d: GuardarRol): Promise<RolDetalle> {
    exigirPermisosDentroDeSolicitante(ctx, d.permisos);
    const id = await this.roles.crear(ctx.organizacionId, { nombre: d.nombre, descripcion: d.descripcion }, await this.aPermisos(d.permisos));
    const creado = aDetalle(await this.leer(ctx, id));
    await this.registrar(ctx, 'crear', creado, undefined);
    return creado;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: GuardarRol): Promise<RolDetalle> {
    const antes = await this.leer(ctx, id);
    exigirPuedeGestionarRol(ctx, antes);
    exigirPermisosDentroDeSolicitante(ctx, d.permisos);
    await this.roles.actualizar(
      ctx.organizacionId,
      id,
      { nombre: d.nombre, descripcion: d.descripcion },
      await this.aPermisos(d.permisos),
    );
    const despues = aDetalle(await this.leer(ctx, id));
    await this.registrar(ctx, 'actualizar', despues, aDetalle(antes));
    return despues;
  }

  async eliminar(ctx: ContextoSolicitud, id: string): Promise<void> {
    const rol = await this.leer(ctx, id);
    exigirPuedeGestionarRol(ctx, rol);
    if (rol.es_sistema || esRolDueno(rol)) {
      throw new ErrorNegocio('ROL_SISTEMA', 'Los roles del sistema no se pueden eliminar.', HttpStatus.CONFLICT);
    }
    if (!(await this.roles.eliminar(ctx.organizacionId, id))) {
      throw new ErrorNegocio(
        'ROL_EN_USO',
        'No se puede eliminar: el rol está asignado o es del sistema.',
        HttpStatus.CONFLICT,
      );
    }
    await this.bitacora.registrar(ctx, {
      modulo: 'roles',
      accion: 'eliminar',
      entidad: 'rol',
      entidad_id: id,
      descripcion: rol.nombre,
      datos_antes: aDetalle(rol) as never,
    });
  }

  private puedeVerRol(ctx: ContextoSolicitud, rol: RolFila): boolean {
    if (ctx.esPropietario) return true;
    return !excedeSilencioso(ctx, mapaPermisos(rol));
  }

  private async leer(ctx: ContextoSolicitud, id: string): Promise<RolFila> {
    const rol = await this.roles.buscar(ctx.organizacionId, id);
    if (!rol) throw new NoEncontrado('El rol');
    return rol;
  }

  private async aPermisos(permisos: Record<string, string>): Promise<PermisoConValor[]> {
    const ids = await this.roles.idsPermisos();
    return Object.entries(permisos)
      .filter(([, valor]) => valor && valor.toLowerCase() !== 'false')
      .map(([codigo, valor]) => {
        const permiso_id = ids.get(codigo);
        if (!permiso_id) throw new ErrorNegocio('PERMISO_INVALIDO', `Permiso desconocido: ${codigo}.`, HttpStatus.UNPROCESSABLE_ENTITY);
        return { permiso_id, valor };
      });
  }

  private async registrar(ctx: ContextoSolicitud, accion: string, despues: RolDetalle, antes: RolDetalle | undefined): Promise<void> {
    await this.bitacora.registrar(ctx, {
      modulo: 'roles',
      accion,
      entidad: 'rol',
      entidad_id: despues.id,
      descripcion: despues.nombre,
      datos_antes: antes ? (antes as never) : null,
      datos_despues: despues as never,
    });
  }
}

function aDetalle(r: RolFila): RolDetalle {
  return {
    id: r.id,
    nombre: r.nombre,
    descripcion: r.descripcion,
    esSistema: r.es_sistema,
    activo: r.estado === 'ACTIVO',
    permisos: mapaPermisos(r),
    usuarios: r.asignaciones.length,
  };
}

function excedeSilencioso(ctx: ContextoSolicitud, permisos: Record<string, string>): boolean {
  if (ctx.esPropietario) return false;
  return permisosExcedidos(ctx.permisos, permisos).length > 0;
}