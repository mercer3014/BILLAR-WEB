import { HttpStatus, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import {
  registrarIngresoCorrecto,
  registrarIntentoFallido,
  textoTiempoRestante,
  verificarBloqueo,
  type ResultadoVerificacionBloqueo,
} from '@taco/shared';
// Importación relativa temporal hasta que @taco/shared reexporte esquemas/auth en index.ts
import type {
  CambiarClave,
  CambiarSucursal,
  Ingresar,
  IngresarPin,
  SucursalDisponible,
  UsuarioActual,
  UsuarioPinDisponible,
} from '@taco/shared';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { ErrorNegocio } from '../errors/error-negocio.js';
import { BitacoraService } from './bitacora.service.js';
import { IntentosModel } from '../models/intentos.model.js';
import {
  UsuariosModel,
  type SucursalActivaFila,
  type UsuarioAuthFila,
} from '../models/usuarios.model.js';
import { hashTokenSha256, SesionesService } from './sesiones.service.js';

/**
 * Hash argon2id sintético válido para ejecutar `argon2.verify` cuando el usuario no existe
 * y evitar filtrar la existencia de cuentas por diferencia de tiempo de respuesta.
 */
const HASH_FALSO_ARGON2ID =
  '$argon2id$v=19$m=65536,t=3,p=4$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

/** Paleta clásica sobria para avatares de la pantalla de selección por PIN. */
const COLORES_AVATAR = [
  '#1B4332',
  '#7F1D1D',
  '#1E3A5F',
  '#78350F',
  '#3F3F46',
  '#14532D',
  '#7C2D12',
  '#0F4C5C',
] as const;

export interface MetadatosSolicitud {
  ip: string | null;
  agenteUsuario: string | null;
  tokenDispositivo?: string | null;
}

export interface ResultadoIngreso {
  token: string;
  usuarioActual: UsuarioActual;
}

/**
 * CAPA SERVICE: reglas de autenticación (contraseña y PIN), bloqueo progresivo,
 * emisión/revocación de sesiones, cambio de sucursal y perfil actual (/auth/yo).
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuariosModel,
    private readonly sesiones: SesionesService,
    private readonly intentos: IntentosModel,
    private readonly bitacora: BitacoraService,
  ) {}

  /** Genera un hash argon2id para contraseñas o PINs. */
  hashSecreto(texto: string): Promise<string> {
    return argon2.hash(texto, { type: argon2.argon2id });
  }

  async ingresarConContrasena(
    datos: Ingresar,
    meta: MetadatosSolicitud,
    ahora: Date = new Date(),
  ): Promise<ResultadoIngreso> {
    const correo = datos.correo.trim().toLowerCase();
    const usuario = await this.usuarios.buscarPorCorreo(correo);

    if (!usuario) {
      await this.verificarHash(HASH_FALSO_ARGON2ID, datos.contrasena);
      await this.intentos.registrar({
        identificador: correo,
        metodo: 'CONTRASENA',
        exitoso: false,
        motivo: 'usuario_no_encontrado',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      throw this.errorCredencialesIncorrectas();
    }

    if (usuario.estado !== 'ACTIVO' || usuario.eliminado_en !== null) {
      await this.verificarHash(HASH_FALSO_ARGON2ID, datos.contrasena);
      await this.intentos.registrar({
        usuario_id: usuario.id,
        identificador: correo,
        metodo: 'CONTRASENA',
        exitoso: false,
        motivo: 'usuario_inactivo',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: usuario.organizacion_id,
        usuarioId: usuario.id,
        accion: 'ingreso_fallido',
        descripcion: 'Intento de ingreso con usuario inactivo',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });
      throw this.errorCredencialesIncorrectas();
    }

    // Evaluar bloqueo, verificar contraseña y registrar fallo de forma atómica con SELECT ... FOR UPDATE
    // Hacia fuera, todo fallo es el mismo 401: un 423 delataría qué correos existen.
    const evaluacion = await this.usuarios.conBloqueoUsuario(usuario.id, async (estadoBloqueo, guardar) => {
      const chequeoBloqueo = verificarBloqueo(estadoBloqueo, ahora);
      if (chequeoBloqueo.bloqueado) {
        return { tipo: 'bloqueado' as const, chequeo: chequeoBloqueo };
      }

      const claveValida = usuario.hash_contrasena
        ? await this.verificarHash(usuario.hash_contrasena, datos.contrasena)
        : (await this.verificarHash(HASH_FALSO_ARGON2ID, datos.contrasena), false);

      if (!claveValida) {
        const nuevoEstado = registrarIntentoFallido(estadoBloqueo, ahora, 'CONTRASENA');
        await guardar(nuevoEstado);
        return {
          tipo: 'fallido' as const,
          nuevoEstado,
          bloqueoActualizado: verificarBloqueo(nuevoEstado, ahora),
        };
      }

      return { tipo: 'valido' as const, estadoBloqueo };
    });

    if (evaluacion.tipo === 'bloqueado') {
      // Mismo trabajo que en los demás caminos para no delatar la cuenta por el tiempo.
      // Va fuera de la transacción para no retener el candado de la fila.
      await this.verificarHash(HASH_FALSO_ARGON2ID, datos.contrasena);
      await this.intentos.registrar({
        usuario_id: usuario.id,
        identificador: correo,
        metodo: 'CONTRASENA',
        exitoso: false,
        motivo: evaluacion.chequeo.permanente ? 'bloqueo_permanente' : 'cuenta_bloqueada',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: usuario.organizacion_id,
        usuarioId: usuario.id,
        accion: 'ingreso_fallido',
        descripcion: 'Intento de ingreso con cuenta bloqueada',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });
      throw this.errorCredencialesIncorrectas();
    }

    if (evaluacion.tipo === 'fallido') {
      const { nuevoEstado, bloqueoActualizado } = evaluacion;
      await this.intentos.registrar({
        usuario_id: usuario.id,
        identificador: correo,
        metodo: 'CONTRASENA',
        exitoso: false,
        motivo: bloqueoActualizado.bloqueado ? 'bloqueo_activado' : 'credenciales_incorrectas',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: usuario.organizacion_id,
        usuarioId: usuario.id,
        accion: 'ingreso_fallido',
        descripcion: 'Contraseña incorrecta',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });

      if (bloqueoActualizado.bloqueado) {
        await this.registrarBitacoraAuth({
          organizacionId: usuario.organizacion_id,
          usuarioId: usuario.id,
          accion: 'bloqueo',
          descripcion: `Cuenta bloqueada temporalmente (nivel ${nuevoEstado.nivelBloqueo})`,
          datosDespues: {
            nivel_bloqueo: nuevoEstado.nivelBloqueo,
            bloqueado_hasta: nuevoEstado.bloqueadoHasta?.toISOString() ?? null,
            bloqueo_permanente: nuevoEstado.bloqueoPermanente,
          },
          ip: meta.ip,
          agenteUsuario: meta.agenteUsuario,
        });
      }

      throw this.errorCredencialesIncorrectas();
    }

    const estadoBloqueo = evaluacion.estadoBloqueo;

    // Después de comprobar la contraseña, para no revelar nada a quien no la conoce
    this.exigirOrganizacionActiva(usuario.organizacion);

    const sucursalesAccesibles = await this.obtenerSucursalesAccesibles(usuario);
    const sucursalObjetivo = this.seleccionarSucursalObjetivo(usuario, sucursalesAccesibles, datos.sucursalId);

    if (datos.sucursalId && !sucursalObjetivo) {
      await this.intentos.registrar({
        usuario_id: usuario.id,
        identificador: correo,
        metodo: 'CONTRASENA',
        exitoso: false,
        motivo: 'sucursal_no_autorizada',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: usuario.organizacion_id,
        usuarioId: usuario.id,
        accion: 'ingreso_fallido',
        descripcion: 'Intento de ingreso a una sucursal no autorizada',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });
      throw new ErrorNegocio(
        'SIN_ACCESO_SUCURSAL',
        'No tienes acceso a la sucursal seleccionada.',
        HttpStatus.FORBIDDEN,
      );
    }

    if (!sucursalObjetivo && !usuario.es_admin_plataforma) {
      await this.intentos.registrar({
        usuario_id: usuario.id,
        identificador: correo,
        metodo: 'CONTRASENA',
        exitoso: false,
        motivo: 'sin_sucursal_asignada',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: usuario.organizacion_id,
        usuarioId: usuario.id,
        accion: 'ingreso_fallido',
        descripcion: 'Usuario sin sucursales activas asignadas',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });
      throw new ErrorNegocio(
        'SIN_SUCURSAL',
        'Tu usuario no tiene una sucursal activa asignada.',
        HttpStatus.FORBIDDEN,
      );
    }

    // Si llega cookie de dispositivo válida de la misma sucursal, la asociamos a la sesión
    let dispositivoId: string | null = null;
    if (meta.tokenDispositivo && sucursalObjetivo) {
      const dispositivo = await this.usuarios.buscarDispositivoPorHash(hashTokenSha256(meta.tokenDispositivo));
      if (dispositivo && dispositivo.sucursal_id === sucursalObjetivo.id) {
        dispositivoId = dispositivo.id;
      }
    }

    const estadoLimpio = registrarIngresoCorrecto(estadoBloqueo);
    await this.usuarios.registrarIngresoContrasenaExitoso(usuario.id, estadoLimpio, ahora);

    const { sesion, token } = await this.sesiones.crear(
      {
        usuarioId: usuario.id,
        sucursalId: sucursalObjetivo?.id ?? null,
        dispositivoId,
        metodo: 'CONTRASENA',
        versionSesion: usuario.version_sesion,
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      },
      ahora,
    );

    await this.intentos.registrar({
      usuario_id: usuario.id,
      sucursal_id: sucursalObjetivo?.id ?? null,
      identificador: correo,
      metodo: 'CONTRASENA',
      exitoso: true,
      ip: meta.ip,
      agente_usuario: meta.agenteUsuario,
    });

    await this.registrarBitacoraAuth({
      organizacionId: usuario.organizacion_id,
      sucursalId: sucursalObjetivo?.id ?? null,
      usuarioId: usuario.id,
      sesionId: sesion.id,
      dispositivoId,
      accion: 'ingreso',
      entidad: 'sesion',
      entidadId: sesion.id,
      descripcion: 'Ingreso con contraseña',
      ip: meta.ip,
      agenteUsuario: meta.agenteUsuario,
    });

    const usuarioActual = this.construirUsuarioActual(usuario, sucursalObjetivo, sucursalesAccesibles);
    return { token, usuarioActual };
  }

  async ingresarConPin(
    datos: IngresarPin,
    meta: MetadatosSolicitud,
    ahora: Date = new Date(),
  ): Promise<ResultadoIngreso> {
    if (!meta.tokenDispositivo) {
      await this.intentos.registrar({
        identificador: datos.usuarioSucursalId,
        metodo: 'PIN',
        exitoso: false,
        motivo: 'dispositivo_no_registrado',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      throw new ErrorNegocio(
        'DISPOSITIVO_NO_REGISTRADO',
        'Este equipo no está registrado para ingresar con PIN.',
        HttpStatus.FORBIDDEN,
      );
    }

    const dispositivo = await this.usuarios.buscarDispositivoPorHash(hashTokenSha256(meta.tokenDispositivo));
    if (!dispositivo) {
      await this.intentos.registrar({
        identificador: datos.usuarioSucursalId,
        metodo: 'PIN',
        exitoso: false,
        motivo: 'dispositivo_invalido',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      throw new ErrorNegocio(
        'DISPOSITIVO_NO_REGISTRADO',
        'Este equipo no está registrado o fue desactivado.',
        HttpStatus.FORBIDDEN,
      );
    }

    const sucursalId = dispositivo.sucursal_id;
    const asignacion = await this.usuarios.buscarUsuarioSucursalPorId(sucursalId, datos.usuarioSucursalId);

    if (
      !asignacion ||
      asignacion.estado !== 'ACTIVO' ||
      asignacion.usuario.estado !== 'ACTIVO' ||
      asignacion.usuario.eliminado_en !== null ||
      asignacion.rol.estado !== 'ACTIVO'
    ) {
      await this.verificarHash(HASH_FALSO_ARGON2ID, datos.pin);
      await this.intentos.registrar({
        usuario_id: asignacion?.usuario_id ?? null,
        sucursal_id: sucursalId,
        identificador: datos.usuarioSucursalId,
        metodo: 'PIN',
        exitoso: false,
        motivo: 'usuario_no_encontrado',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: dispositivo.sucursal.organizacion_id,
        sucursalId,
        usuarioId: asignacion?.usuario_id ?? null,
        dispositivoId: dispositivo.id,
        accion: 'ingreso_fallido',
        entidad: 'usuario_sucursal',
        entidadId: asignacion?.id ?? null,
        descripcion: 'Intento de ingreso con PIN para usuario no disponible en la sucursal',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });
      throw this.errorCredencialesIncorrectas();
    }

    // Evaluar bloqueo, verificar PIN y actualizar contadores de forma atómica con SELECT ... FOR UPDATE
    const evaluacion = await this.usuarios.conBloqueoUsuarioSucursal(
      sucursalId,
      asignacion.id,
      async (estadoBloqueoPin, guardar) => {
        const chequeoBloqueo = verificarBloqueo(estadoBloqueoPin, ahora);
        if (chequeoBloqueo.bloqueado) {
          return { tipo: 'bloqueado' as const, chequeo: chequeoBloqueo };
        }

        const pinValido = asignacion.hash_pin
          ? await this.verificarHash(asignacion.hash_pin, datos.pin)
          : (await this.verificarHash(HASH_FALSO_ARGON2ID, datos.pin), false);

        if (!pinValido) {
          const nuevoEstado = registrarIntentoFallido(estadoBloqueoPin, ahora, 'PIN');
          await guardar(nuevoEstado);
          return {
            tipo: 'fallido' as const,
            nuevoEstado,
            bloqueoActualizado: verificarBloqueo(nuevoEstado, ahora),
          };
        }

        const estadoLimpio = registrarIngresoCorrecto(estadoBloqueoPin);
        await guardar(estadoLimpio, {
          usuarioId: asignacion.usuario_id,
          dispositivoId: dispositivo.id,
          ahora,
        });
        return { tipo: 'valido' as const };
      },
    );

    if (evaluacion.tipo === 'bloqueado') {
      await this.intentos.registrar({
        usuario_id: asignacion.usuario_id,
        sucursal_id: sucursalId,
        identificador: datos.usuarioSucursalId,
        metodo: 'PIN',
        exitoso: false,
        motivo: evaluacion.chequeo.permanente ? 'bloqueo_permanente' : 'cuenta_bloqueada',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: dispositivo.sucursal.organizacion_id,
        sucursalId,
        usuarioId: asignacion.usuario_id,
        dispositivoId: dispositivo.id,
        accion: 'ingreso_fallido',
        entidad: 'usuario_sucursal',
        entidadId: asignacion.id,
        descripcion: 'Intento de ingreso con PIN estando bloqueado',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });
      throw this.errorCuentaBloqueada(evaluacion.chequeo);
    }

    if (evaluacion.tipo === 'fallido') {
      const { nuevoEstado, bloqueoActualizado } = evaluacion;
      await this.intentos.registrar({
        usuario_id: asignacion.usuario_id,
        sucursal_id: sucursalId,
        identificador: datos.usuarioSucursalId,
        metodo: 'PIN',
        exitoso: false,
        motivo: bloqueoActualizado.bloqueado ? 'bloqueo_activado' : 'credenciales_incorrectas',
        ip: meta.ip,
        agente_usuario: meta.agenteUsuario,
      });
      await this.registrarBitacoraAuth({
        organizacionId: dispositivo.sucursal.organizacion_id,
        sucursalId,
        usuarioId: asignacion.usuario_id,
        dispositivoId: dispositivo.id,
        accion: 'ingreso_fallido',
        entidad: 'usuario_sucursal',
        entidadId: asignacion.id,
        descripcion: 'PIN incorrecto',
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      });

      if (bloqueoActualizado.bloqueado) {
        await this.registrarBitacoraAuth({
          organizacionId: dispositivo.sucursal.organizacion_id,
          sucursalId,
          usuarioId: asignacion.usuario_id,
          dispositivoId: dispositivo.id,
          accion: 'bloqueo',
          entidad: 'usuario_sucursal',
          entidadId: asignacion.id,
          descripcion: bloqueoActualizado.permanente
            ? 'PIN bloqueado de forma permanente por intentos fallidos'
            : `PIN bloqueado temporalmente (nivel ${nuevoEstado.nivelBloqueo})`,
          datosDespues: {
            nivel_bloqueo_pin: nuevoEstado.nivelBloqueo,
            pin_bloqueado_hasta: nuevoEstado.bloqueadoHasta?.toISOString() ?? null,
            bloqueo_permanente: bloqueoActualizado.permanente,
          },
          ip: meta.ip,
          agenteUsuario: meta.agenteUsuario,
        });
        throw this.errorCuentaBloqueada(bloqueoActualizado);
      }

      throw this.errorCredencialesIncorrectas();
    }

    this.exigirOrganizacionActiva(asignacion.usuario.organizacion);

    const { sesion, token } = await this.sesiones.crear(
      {
        usuarioId: asignacion.usuario_id,
        sucursalId,
        dispositivoId: dispositivo.id,
        metodo: 'PIN',
        versionSesion: asignacion.usuario.version_sesion,
        ip: meta.ip,
        agenteUsuario: meta.agenteUsuario,
      },
      ahora,
    );

    await this.intentos.registrar({
      usuario_id: asignacion.usuario_id,
      sucursal_id: sucursalId,
      identificador: datos.usuarioSucursalId,
      metodo: 'PIN',
      exitoso: true,
      ip: meta.ip,
      agente_usuario: meta.agenteUsuario,
    });

    await this.registrarBitacoraAuth({
      organizacionId: dispositivo.sucursal.organizacion_id,
      sucursalId,
      usuarioId: asignacion.usuario_id,
      sesionId: sesion.id,
      dispositivoId: dispositivo.id,
      accion: 'ingreso',
      entidad: 'sesion',
      entidadId: sesion.id,
      descripcion: 'Ingreso con PIN',
      ip: meta.ip,
      agenteUsuario: meta.agenteUsuario,
    });

    const sucursalesAccesibles = await this.obtenerSucursalesAccesibles(asignacion.usuario);
    const usuarioActual = this.construirUsuarioActual(asignacion.usuario, asignacion.sucursal, sucursalesAccesibles);
    return { token, usuarioActual };
  }

  async listarUsuariosPin(tokenDispositivo: string | null): Promise<UsuarioPinDisponible[]> {
    if (!tokenDispositivo) {
      throw new ErrorNegocio(
        'DISPOSITIVO_NO_REGISTRADO',
        'Este equipo no está registrado para ingresar con PIN.',
        HttpStatus.FORBIDDEN,
      );
    }

    const dispositivo = await this.usuarios.buscarDispositivoPorHash(hashTokenSha256(tokenDispositivo));
    if (!dispositivo) {
      throw new ErrorNegocio(
        'DISPOSITIVO_NO_REGISTRADO',
        'Este equipo no está registrado o fue desactivado.',
        HttpStatus.FORBIDDEN,
      );
    }
    this.exigirOrganizacionActiva(dispositivo.sucursal.organizacion);

    const filas = await this.usuarios.listarUsuariosPinPorSucursal(dispositivo.sucursal_id);
    return filas.map((fila) => {
      const nombres = fila.usuario.persona.nombres.trim();
      const apellidos = fila.usuario.persona.apellidos?.trim() ?? null;
      return {
        usuarioSucursalId: fila.id,
        nombre: formatearNombreCompleto(nombres, apellidos),
        iniciales: calcularIniciales(nombres, apellidos),
        rol: fila.rol.nombre,
        color: calcularColorAvatar(fila.id),
      };
    });
  }

  /**
   * Cambia la contraseña propia. Probar contraseñas actuales cuenta para el bloqueo progresivo,
   * igual que al ingresar. Al terminar, solo queda viva una sesión nueva en este equipo.
   */
  async cambiarClave(ctx: ContextoSolicitud, datos: CambiarClave, ahora: Date = new Date()): Promise<ResultadoIngreso> {
    const sesionActual = await this.sesiones.buscarMetodoPorId(ctx.sesionId);
    const usuario = await this.usuarios.buscarPorId(ctx.usuarioId);
    if (!sesionActual || !usuario || usuario.estado !== 'ACTIVO' || usuario.eliminado_en !== null) {
      throw new ErrorNegocio('SESION_INVALIDA', 'Tu sesión terminó. Vuelve a ingresar.', HttpStatus.UNAUTHORIZED);
    }
    const hashActual = usuario.hash_contrasena;
    if (!hashActual) {
      throw new ErrorNegocio(
        'SIN_CONTRASENA',
        'Tu usuario ingresa solo con PIN: no tiene una contraseña que cambiar.',
        HttpStatus.CONFLICT,
      );
    }

    const evaluacion = await this.usuarios.conBloqueoUsuario(usuario.id, async (estado, guardar) => {
      const bloqueo = verificarBloqueo(estado, ahora);
      if (bloqueo.bloqueado) return { tipo: 'bloqueado' as const, bloqueo };
      if (!(await this.verificarHash(hashActual, datos.claveActual))) {
        await guardar(registrarIntentoFallido(estado, ahora, 'CONTRASENA'));
        return { tipo: 'fallido' as const };
      }
      await guardar(registrarIngresoCorrecto(estado));
      return { tipo: 'valido' as const };
    });

    if (evaluacion.tipo === 'bloqueado') throw this.errorCuentaBloqueada(evaluacion.bloqueo);
    if (evaluacion.tipo === 'fallido') {
      await this.bitacora.registrar(ctx, {
        modulo: 'auth', accion: 'cambio_clave_rechazado', entidad: 'usuario', entidad_id: usuario.id,
        descripcion: 'Contraseña actual incorrecta',
      });
      throw new ErrorNegocio('CLAVE_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta.', HttpStatus.UNAUTHORIZED);
    }
    if (datos.claveNueva === datos.claveActual) {
      throw new ErrorNegocio(
        'CLAVE_IGUAL',
        'La contraseña nueva tiene que ser distinta de la actual.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const versionSesion = await this.usuarios.cambiarContrasena(usuario.id, await this.hashSecreto(datos.claveNueva));
    await this.sesiones.revocar(ctx.sesionId, ahora);
    const { token } = await this.sesiones.crear(
      {
        usuarioId: usuario.id,
        sucursalId: ctx.sucursalId,
        dispositivoId: ctx.dispositivoId,
        metodo: sesionActual.metodo,
        versionSesion,
        ip: ctx.ip,
        agenteUsuario: ctx.agenteUsuario,
      },
      ahora,
    );
    await this.bitacora.registrar(ctx, {
      modulo: 'auth', accion: 'cambiar_clave', entidad: 'usuario', entidad_id: usuario.id,
      descripcion: 'Cambio de contraseña',
    });

    const sucursales = await this.obtenerSucursalesAccesibles(usuario);
    const sucursal = sucursales.find((s) => s.id === ctx.sucursalId) ?? null;
    const usuarioActual = this.construirUsuarioActual({ ...usuario, debe_cambiar_clave: false }, sucursal, sucursales);
    return { token, usuarioActual };
  }

  async salir(ctx: ContextoSolicitud, ahora: Date = new Date()): Promise<void> {
    await this.sesiones.revocar(ctx.sesionId, ahora);
    if (ctx.organizacionId) {
      await this.bitacora.registrar(ctx, {
        modulo: 'auth',
        accion: 'salida',
        entidad: 'sesion',
        entidad_id: ctx.sesionId,
        descripcion: 'Cierre de sesión',
      });
    }
  }

  async obtenerYo(ctx: ContextoSolicitud): Promise<UsuarioActual> {
    const usuario = await this.usuarios.buscarPorId(ctx.usuarioId);
    if (!usuario || usuario.estado !== 'ACTIVO' || usuario.eliminado_en !== null) {
      throw new ErrorNegocio('SESION_INVALIDA', 'Tu sesión terminó. Vuelve a ingresar.', HttpStatus.UNAUTHORIZED);
    }

    const sucursalesAccesibles = await this.obtenerSucursalesAccesibles(usuario);
    const sucursalActual = ctx.sucursalId
      ? (sucursalesAccesibles.find((s) => s.id === ctx.sucursalId) ?? null)
      : null;

    return this.construirUsuarioActual(usuario, sucursalActual, sucursalesAccesibles);
  }

  async cambiarSucursal(
    ctx: ContextoSolicitud,
    datos: CambiarSucursal,
    ahora: Date = new Date(),
  ): Promise<ResultadoIngreso> {
    const sesionActual = await this.sesiones.buscarMetodoPorId(ctx.sesionId);
    if (!sesionActual) {
      throw new ErrorNegocio('SESION_INVALIDA', 'Tu sesión terminó. Vuelve a ingresar.', HttpStatus.UNAUTHORIZED);
    }
    // El PIN está atado a su dispositivo y a su sucursal (ADR-001)
    if (sesionActual.metodo === 'PIN') {
      throw new ErrorNegocio(
        'REQUIERE_CONTRASENA',
        'Para cambiar de sucursal ingresa con tu correo',
        HttpStatus.FORBIDDEN,
      );
    }

    const usuario = await this.usuarios.buscarPorId(ctx.usuarioId);
    if (!usuario || usuario.estado !== 'ACTIVO' || usuario.eliminado_en !== null) {
      throw new ErrorNegocio('SESION_INVALIDA', 'Tu sesión terminó. Vuelve a ingresar.', HttpStatus.UNAUTHORIZED);
    }

    const sucursalesAccesibles = await this.obtenerSucursalesAccesibles(usuario);
    const sucursalDestino = sucursalesAccesibles.find((s) => s.id === datos.sucursalId) ?? null;

    if (!sucursalDestino) {
      throw new ErrorNegocio(
        'SIN_ACCESO_SUCURSAL',
        'No tienes acceso a la sucursal seleccionada.',
        HttpStatus.FORBIDDEN,
      );
    }

    const dispositivoId = sucursalDestino.id === ctx.sucursalId ? ctx.dispositivoId : null;

    await this.sesiones.revocar(ctx.sesionId, ahora);

    const { sesion: nuevaSesion, token } = await this.sesiones.crear(
      {
        usuarioId: usuario.id,
        sucursalId: sucursalDestino.id,
        dispositivoId,
        metodo: sesionActual.metodo,
        versionSesion: usuario.version_sesion,
        ip: ctx.ip,
        agenteUsuario: ctx.agenteUsuario,
      },
      ahora,
    );

    await this.registrarBitacoraAuth({
      organizacionId: usuario.organizacion_id,
      sucursalId: sucursalDestino.id,
      usuarioId: usuario.id,
      sesionId: nuevaSesion.id,
      dispositivoId,
      accion: 'cambio_sucursal',
      entidad: 'sesion',
      entidadId: nuevaSesion.id,
      descripcion: `Cambio a sucursal ${sucursalDestino.nombre}`,
      datosDespues: {
        sucursal_anterior_id: ctx.sucursalId || null,
        sucursal_nueva_id: sucursalDestino.id,
      },
      ip: ctx.ip,
      agenteUsuario: ctx.agenteUsuario,
    });

    const usuarioActual = this.construirUsuarioActual(usuario, sucursalDestino, sucursalesAccesibles);
    return { token, usuarioActual };
  }

  private async verificarHash(hash: string, texto: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, texto);
    } catch {
      return false;
    }
  }

  private exigirOrganizacionActiva(organizacion: { estado: string } | null): void {
    if (organizacion && organizacion.estado !== 'ACTIVO') {
      throw new ErrorNegocio(
        'ORGANIZACION_INACTIVA',
        'El acceso de tu empresa está suspendido. Contacta al administrador.',
        HttpStatus.FORBIDDEN,
      );
    }
  }

  private errorCredencialesIncorrectas(): ErrorNegocio {
    return new ErrorNegocio('CREDENCIALES_INCORRECTAS', 'Credenciales incorrectas.', HttpStatus.UNAUTHORIZED);
  }

  private errorCuentaBloqueada(bloqueo: ResultadoVerificacionBloqueo): ErrorNegocio {
    const mensaje = bloqueo.permanente
      ? 'Cuenta bloqueada de forma permanente. Contacta a un administrador.'
      : `Cuenta bloqueada. Intenta en ${textoTiempoRestante(bloqueo.segundosRestantes)}.`;
    return new ErrorNegocio('CUENTA_BLOQUEADA', mensaje, HttpStatus.LOCKED);
  }

  private async obtenerSucursalesAccesibles(usuario: UsuarioAuthFila): Promise<SucursalActivaFila[]> {
    if (usuario.es_propietario && usuario.organizacion_id) {
      return this.usuarios.listarSucursalesActivasOrganizacion(usuario.organizacion_id);
    }

    return usuario.sucursales
      .filter((s) => s.estado === 'ACTIVO' && s.sucursal.estado === 'ACTIVO' && s.sucursal.eliminado_en === null && s.rol.estado === 'ACTIVO')
      .map((s) => s.sucursal);
  }

  private seleccionarSucursalObjetivo(
    usuario: UsuarioAuthFila,
    sucursalesAccesibles: SucursalActivaFila[],
    sucursalSolicitadaId?: string,
  ): SucursalActivaFila | null {
    if (sucursalSolicitadaId) {
      return sucursalesAccesibles.find((s) => s.id === sucursalSolicitadaId) ?? null;
    }
    if (sucursalesAccesibles.length > 0) {
      return sucursalesAccesibles[0];
    }
    return usuario.es_admin_plataforma ? null : null;
  }

  private construirUsuarioActual(
    usuario: UsuarioAuthFila,
    sucursalActual: SucursalActivaFila | null,
    sucursalesAccesibles: SucursalActivaFila[],
  ): UsuarioActual {
    const asignacionActual = sucursalActual
      ? (usuario.sucursales.find(
          (s) => s.sucursal_id === sucursalActual.id && s.estado === 'ACTIVO' && s.rol.estado === 'ACTIVO',
        ) ?? null)
      : null;

    const permisos: Record<string, string> = {};
    if (asignacionActual) {
      for (const rp of asignacionActual.rol.permisos) {
        permisos[rp.permiso.codigo] = rp.valor && rp.valor.length > 0 ? rp.valor : 'true';
      }
    }

    const rolPorSucursal = new Map(
      usuario.sucursales
        .filter((s) => s.estado === 'ACTIVO' && s.rol.estado === 'ACTIVO')
        .map((s) => [s.sucursal_id, s.rol.nombre]),
    );

    const sucursalesDisponibles: SucursalDisponible[] = sucursalesAccesibles.map((s) => ({
      id: s.id,
      codigo: s.codigo,
      nombre: s.nombre,
      rol: rolPorSucursal.get(s.id) ?? (usuario.es_propietario ? 'Propietario' : 'Sin rol'),
    }));

    const nombres = usuario.persona.nombres.trim();
    const apellidos = usuario.persona.apellidos?.trim() ?? null;

    return {
      usuario: {
        id: usuario.id,
        organizacionId: usuario.organizacion_id,
        nombre: formatearNombreCompleto(nombres, apellidos),
        nombres,
        apellidos,
        correo: usuario.correo,
        esPropietario: usuario.es_propietario,
        esAdminPlataforma: usuario.es_admin_plataforma,
        debeCambiarClave: usuario.debe_cambiar_clave,
      },
      sucursal: sucursalActual
        ? {
            id: sucursalActual.id,
            codigo: sucursalActual.codigo,
            nombre: sucursalActual.nombre,
            zonaHoraria: sucursalActual.zona_horaria,
          }
        : null,
      rol: asignacionActual
        ? {
            id: asignacionActual.rol.id,
            nombre: asignacionActual.rol.nombre,
          }
        : null,
      permisos,
      sucursalesDisponibles,
    };
  }

  private async registrarBitacoraAuth(params: {
    organizacionId: string | null;
    sucursalId?: string | null;
    usuarioId?: string | null;
    sesionId?: string | null;
    dispositivoId?: string | null;
    accion: 'ingreso' | 'ingreso_fallido' | 'bloqueo' | 'salida' | 'cambio_sucursal';
    entidad?: string;
    entidadId?: string | null;
    descripcion?: string;
    datosDespues?: Record<string, unknown>;
    ip: string | null;
    agenteUsuario: string | null;
  }): Promise<void> {
    if (!params.organizacionId) return;

    const ctxSintetico: ContextoSolicitud = {
      organizacionId: params.organizacionId,
      sucursalId: (params.sucursalId ?? null) as unknown as string,
      usuarioId: (params.usuarioId ?? null) as unknown as string,
      sesionId: (params.sesionId ?? null) as unknown as string,
      dispositivoId: params.dispositivoId ?? null,
      permisos: {},
      ip: params.ip,
      agenteUsuario: params.agenteUsuario,
    };

    await this.bitacora.registrar(ctxSintetico, {
      modulo: 'auth',
      accion: params.accion,
      entidad: params.entidad ?? 'usuario',
      entidad_id: params.entidadId ?? params.usuarioId ?? null,
      descripcion: params.descripcion ?? null,
      datos_despues: (params.datosDespues ?? null) as never,
      sucursal_id: params.sucursalId ?? null,
      usuario_id: params.usuarioId ?? null,
      sesion_id: params.sesionId ?? null,
      dispositivo_id: params.dispositivoId ?? null,
      ip: params.ip,
      agente_usuario: params.agenteUsuario,
    });
  }
}

function formatearNombreCompleto(nombres: string, apellidos: string | null): string {
  return apellidos ? `${nombres} ${apellidos}`.trim() : nombres;
}

function calcularIniciales(nombres: string, apellidos: string | null): string {
  const primeraNombre = nombres.split(/\s+/).filter(Boolean)[0] ?? '';
  const primeraApellido = apellidos?.split(/\s+/).filter(Boolean)[0] ?? '';
  if (primeraNombre && primeraApellido) {
    return `${primeraNombre[0]}${primeraApellido[0]}`.toUpperCase();
  }
  return primeraNombre.slice(0, 2).toUpperCase() || 'US';
}

function calcularColorAvatar(semilla: string): string {
  let acumulado = 0;
  for (let i = 0; i < semilla.length; i++) {
    acumulado = (acumulado * 31 + semilla.charCodeAt(i)) >>> 0;
  }
  return COLORES_AVATAR[acumulado % COLORES_AVATAR.length];
}
