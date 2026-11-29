import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AsignacionUsuario,
  type CambiarPin,
  type CrearUsuario,
  type EstadoUsuarioEntrada,
  type UsuarioAdministrado,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { RolesModel } from '../models/roles.model.js';
import { UsuariosAdminModel, type UsuarioAdminFila } from '../models/usuarios-admin.model.js';
import { UsuariosModel } from '../models/usuarios.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { AuthService } from './auth.service.js';
import { BitacoraService } from './bitacora.service.js';
import {
  esRolDueno,
  exigirPermisosDentroDeSolicitante,
  exigirPuedeGestionarRol,
  mapaPermisos,
} from './reglas-roles.js';

/**
 * CAPA SERVICE: administración de usuarios.
 */
@Injectable()
export class UsuariosService {
  constructor(
    private readonly usuarios: UsuariosModel,
    private readonly admin: UsuariosAdminModel,
    private readonly roles: RolesModel,
    private readonly auth: AuthService,
    private readonly bitacora: BitacoraService,
  ) {}

  async listar(ctx: ContextoSolicitud): Promise<UsuarioAdministrado[]> {
    const soloSucursal = ctx.esPropietario ? null : ctx.sucursalId;
    const filas = await this.admin.listar(ctx.organizacionId, soloSucursal);
    return filas
      .filter((u) => this.puedeVer(ctx, u))
      .map((u) => aAdministrado(u, ctx));
  }

  async crear(ctx: ContextoSolicitud, d: CrearUsuario): Promise<UsuarioAdministrado> {
    const rol = await this.leerRol(ctx, d.rolId);
    exigirPermisosDentroDeSolicitante(ctx, mapaPermisos(rol));
    if (d.correo && (await this.admin.correoEnUso(d.correo))) {
      throw new ErrorNegocio('CORREO_DUPLICADO', 'Ese correo ya está registrado.', HttpStatus.CONFLICT);
    }
    const hashContrasena = d.contrasena ? await this.auth.hashSecreto(d.contrasena) : null;
    const hashPin = d.pin ? await this.auth.hashSecreto(d.pin) : null;
    const id = await this.admin.crear({
      organizacionId: ctx.organizacionId,
      sucursalId: ctx.sucursalId,
      nombres: d.nombres,
      apellidos: d.apellidos ?? null,
      correo: d.correo ?? null,
      hashContrasena,
      debeCambiarClave: Boolean(d.contrasena && d.correo),
      rolId: d.rolId,
      hashPin,
    });
    const creado = await this.leerAdmin(ctx, id);
    await this.bitacora.registrar(ctx, {
      modulo: 'usuarios',
      accion: 'crear',
      entidad: 'usuario',
      entidad_id: id,
      descripcion: nombrePersona(creado),
      datos_despues: resumenBitacora(creado),
    });
    return aAdministrado(creado, ctx);
  }

  async actualizarAsignacion(ctx: ContextoSolicitud, usuarioId: string, d: AsignacionUsuario): Promise<UsuarioAdministrado> {
    const usuario = await this.leerAdmin(ctx, usuarioId);
    const rolActual = asignacionEnSucursal(usuario, ctx.sucursalId);
    if (rolActual) exigirPuedeGestionarRol(ctx, rolActual.rol);

    const rolNuevo = await this.leerRol(ctx, d.rolId);
    exigirPermisosDentroDeSolicitante(ctx, mapaPermisos(rolNuevo));

    const eraDuenoActivo =
      rolActual?.estado === 'ACTIVO' && rolActual.rol.estado === 'ACTIVO' && esRolDueno(rolActual.rol);
    const dejaDeSerDueno = eraDuenoActivo && (!d.activo || !esRolDueno(rolNuevo));
    if (dejaDeSerDueno && (await this.admin.contarDuenosActivos(ctx.organizacionId, usuarioId)) === 0) {
      throw new ErrorNegocio(
        'ULTIMO_DUENO',
        'No puedes quitar ni desactivar al último Dueño activo de la organización.',
        HttpStatus.CONFLICT,
      );
    }

    const estado = d.activo ? 'ACTIVO' : 'INACTIVO';
    await this.admin.conOrganizacionBloqueada(ctx.organizacionId, async (op) => {
      await op.guardarAsignacion(usuarioId, ctx.sucursalId, d.rolId, estado);
    });

    const despues = await this.leerAdmin(ctx, usuarioId);
    await this.bitacora.registrar(ctx, {
      modulo: 'usuarios',
      accion: 'asignacion',
      entidad: 'usuario',
      entidad_id: usuarioId,
      descripcion: nombrePersona(despues),
      datos_antes: resumenAsignacion(usuario, ctx.sucursalId),
      datos_despues: resumenAsignacion(despues, ctx.sucursalId),
    });
    return aAdministrado(despues, ctx);
  }

  async cambiarEstado(ctx: ContextoSolicitud, usuarioId: string, d: EstadoUsuarioEntrada): Promise<UsuarioAdministrado> {
    const usuario = await this.leerAdmin(ctx, usuarioId);
    const rolSucursal = asignacionEnSucursal(usuario, ctx.sucursalId);
    if (rolSucursal) exigirPuedeGestionarRol(ctx, rolSucursal.rol);

    if (!d.activo) {
      await this.exigirPuedeDesactivar(ctx, usuario);
    }

    const estado = d.activo ? 'ACTIVO' : 'INACTIVO';
    await this.admin.conOrganizacionBloqueada(ctx.organizacionId, async (op) => {
      if (!d.activo && usuario.es_propietario && !(await op.hayOtroPropietario(usuarioId))) {
        throw new ErrorNegocio(
          'ULTIMO_PROPIETARIO',
          'Debe quedar al menos un propietario activo en la organización.',
          HttpStatus.CONFLICT,
        );
      }
      await op.guardarEstado(usuarioId, estado);
    });

    const despues = await this.leerAdmin(ctx, usuarioId);
    await this.bitacora.registrar(ctx, {
      modulo: 'usuarios',
      accion: d.activo ? 'activar' : 'desactivar',
      entidad: 'usuario',
      entidad_id: usuarioId,
      descripcion: nombrePersona(despues),
      datos_antes: { activo: usuario.estado === 'ACTIVO' },
      datos_despues: { activo: d.activo },
    });
    return aAdministrado(despues, ctx);
  }

  async cambiarPin(ctx: ContextoSolicitud, usuarioId: string, d: CambiarPin): Promise<void> {
    const usuario = await this.leerAdmin(ctx, usuarioId);
    const asign = asignacionEnSucursal(usuario, ctx.sucursalId);
    if (!asign) throw new NoEncontrado('El usuario');
    exigirPuedeGestionarRol(ctx, asign.rol);

    const hashPin = await this.auth.hashSecreto(d.pin);
    const ahora = new Date();
    await this.admin.guardarPin(usuarioId, ctx.sucursalId, hashPin, ctx.sesionId, ahora);
    await this.bitacora.registrar(ctx, {
      modulo: 'usuarios',
      accion: 'cambiar_pin',
      entidad: 'usuario',
      entidad_id: usuarioId,
      descripcion: nombrePersona(usuario),
    });
  }

  async forzarCambioClave(ctx: ContextoSolicitud, usuarioId: string): Promise<void> {
    const usuario = await this.leerAdmin(ctx, usuarioId);
    const asign = asignacionEnSucursal(usuario, ctx.sucursalId);
    if (asign) exigirPuedeGestionarRol(ctx, asign.rol);
    if (!usuario.hash_contrasena) {
      throw new ErrorNegocio('SIN_CONTRASENA', 'Este usuario solo entra con PIN.', HttpStatus.UNPROCESSABLE_ENTITY);
    }

    await this.admin.forzarCambioClave(usuarioId);
    await this.bitacora.registrar(ctx, {
      modulo: 'usuarios',
      accion: 'forzar_cambio_clave',
      entidad: 'usuario',
      entidad_id: usuarioId,
      descripcion: nombrePersona(usuario),
    });
  }

  /**
   * Quita el bloqueo por intentos fallidos (contraseña y PIN de la sucursal actual).
   * Solo el propietario puede desbloquear a alguien que no está asignado a esta sucursal.
   */
  async desbloquear(ctx: ContextoSolicitud, usuarioId: string): Promise<void> {
    const antes = await this.usuarios.buscarBloqueos(ctx.organizacionId, ctx.sucursalId, usuarioId);
    if (!antes || (!ctx.esPropietario && antes.sucursales.length === 0)) {
      throw new NoEncontrado('El usuario');
    }

    await this.usuarios.desbloquear(ctx.sucursalId, usuarioId);

    const pin = antes.sucursales[0];
    await this.bitacora.registrar(ctx, {
      modulo: 'usuarios',
      accion: 'desbloquear',
      entidad: 'usuario',
      entidad_id: usuarioId,
      descripcion: 'Bloqueo por intentos fallidos reiniciado',
      datos_antes: {
        intentos_fallidos: antes.intentos_fallidos,
        nivel_bloqueo: antes.nivel_bloqueo,
        bloqueado_hasta: antes.bloqueado_hasta?.toISOString() ?? null,
        bloqueo_permanente: antes.bloqueo_permanente,
        intentos_pin: pin?.intentos_pin ?? null,
        nivel_bloqueo_pin: pin?.nivel_bloqueo_pin ?? null,
        pin_bloqueado_hasta: pin?.pin_bloqueado_hasta?.toISOString() ?? null,
      },
      datos_despues: { nivel_bloqueo: 0, nivel_bloqueo_pin: pin ? 0 : null },
    });
  }

  private async exigirPuedeDesactivar(ctx: ContextoSolicitud, usuario: UsuarioAdminFila): Promise<void> {
    const esDuenoActivo = usuario.sucursales.some(
      (s) => s.estado === 'ACTIVO' && s.rol.estado === 'ACTIVO' && esRolDueno(s.rol),
    );
    if (esDuenoActivo && (await this.admin.contarDuenosActivos(ctx.organizacionId, usuario.id)) === 0) {
      throw new ErrorNegocio(
        'ULTIMO_DUENO',
        'No puedes desactivar al último Dueño activo de la organización.',
        HttpStatus.CONFLICT,
      );
    }
  }

  private puedeVer(ctx: ContextoSolicitud, usuario: UsuarioAdminFila): boolean {
    if (ctx.esPropietario || usuario.id === ctx.usuarioId) return true;
    const asign = asignacionEnSucursal(usuario, ctx.sucursalId);
    if (!asign) return true;
    try {
      exigirPuedeGestionarRol(ctx, asign.rol);
      return true;
    } catch {
      return false;
    }
  }

  private async leerAdmin(ctx: ContextoSolicitud, id: string): Promise<UsuarioAdminFila> {
    const usuario = await this.admin.buscar(ctx.organizacionId, id);
    if (!usuario) throw new NoEncontrado('El usuario');
    return usuario;
  }

  private async leerRol(ctx: ContextoSolicitud, id: string) {
    const rol = await this.roles.buscar(ctx.organizacionId, id);
    if (!rol || rol.estado !== 'ACTIVO') throw new NoEncontrado('El rol');
    return rol;
  }
}

function asignacionEnSucursal(usuario: UsuarioAdminFila, sucursalId: string) {
  return usuario.sucursales.find((s) => s.sucursal_id === sucursalId) ?? null;
}

function nombrePersona(u: UsuarioAdminFila): string {
  return [u.persona.nombres, u.persona.apellidos].filter(Boolean).join(' ').trim();
}

function estaBloqueado(u: UsuarioAdminFila, sucursalId: string, ahora = new Date()): boolean {
  if (u.bloqueo_permanente) return true;
  if (u.bloqueado_hasta && u.bloqueado_hasta > ahora) return true;
  const pin = asignacionEnSucursal(u, sucursalId);
  if (!pin) return false;
  if (pin.nivel_bloqueo_pin > 0 && pin.pin_bloqueado_hasta && pin.pin_bloqueado_hasta > ahora) return true;
  return pin.nivel_bloqueo_pin > 0 && !pin.pin_bloqueado_hasta;
}

function aAdministrado(u: UsuarioAdminFila, ctx: ContextoSolicitud): UsuarioAdministrado {
  const asign = asignacionEnSucursal(u, ctx.sucursalId);
  const otras = u.sucursales.filter((s) => s.sucursal_id !== ctx.sucursalId);
  return {
    id: u.id,
    nombre: nombrePersona(u),
    correo: u.correo,
    esPropietario: u.es_propietario,
    esTuUsuario: u.id === ctx.usuarioId,
    activo: u.estado === 'ACTIVO',
    tieneContrasena: Boolean(u.hash_contrasena),
    debeCambiarClave: u.debe_cambiar_clave,
    bloqueado: estaBloqueado(u, ctx.sucursalId),
    ultimoIngresoEn: u.ultimo_ingreso_en?.toISOString() ?? null,
    asignacion: asign
      ? {
          rolId: asign.rol.id,
          rol: asign.rol.nombre,
          activo: asign.estado === 'ACTIVO',
          tienePin: Boolean(asign.hash_pin),
        }
      : null,
    enOtrasSucursales: otras.length > 0,
  };
}

function resumenBitacora(u: UsuarioAdminFila) {
  return { id: u.id, nombre: nombrePersona(u), correo: u.correo, activo: u.estado === 'ACTIVO' };
}

function resumenAsignacion(u: UsuarioAdminFila, sucursalId: string) {
  const a = asignacionEnSucursal(u, sucursalId);
  if (!a) return null;
  return { rolId: a.rol.id, rol: a.rol.nombre, activo: a.estado === 'ACTIVO' };
}