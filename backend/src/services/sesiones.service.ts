import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';
import type { MetodoIngreso } from '../generated/prisma/client.js';
import { SesionesModel, type SesionConRelaciones, type SesionCreadaFila } from '../models/sesiones.model.js';

export const COOKIE_SESION = 'taco_sesion';
export const COOKIE_DISPOSITIVO = 'taco_dispositivo';

const MINUTOS_SESION_POR_DEFECTO = 720;
const INTERVALO_ACTUALIZACION_ACTIVIDAD_MS = 60_000;
const TTL_CACHE_SESION_MS = process.env.VITEST ? 0 : 15_000;
const MAX_ENTRADAS_CACHE_SESION = 500;

/** Calcula el SHA-256 hexadecimal de un token (nunca se guarda en claro en la base). */
export function hashTokenSha256(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Genera un token aleatorio criptográficamente seguro de 32 bytes. */
export function generarTokenAleatorio(): string {
  return randomBytes(32).toString('base64url');
}

export interface EntradaCrearSesion {
  usuarioId: string;
  sucursalId: string | null;
  dispositivoId: string | null;
  metodo: MetodoIngreso;
  versionSesion: number;
  ip: string | null;
  agenteUsuario: string | null;
}

export interface ResultadoCrearSesion {
  sesion: SesionCreadaFila;
  token: string;
}

export interface SesionValidada {
  sesionId: string;
  usuarioId: string;
  organizacionId: string | null;
  sucursalId: string | null;
  dispositivoId: string | null;
  esPropietario: boolean;
  esAdminPlataforma: boolean;
  permisos: Record<string, string>;
  /** Mientras sea true solo se permiten las rutas de `auth/*`. */
  debeCambiarClave: boolean;
  organizacionActiva: boolean;
  renovada: boolean;
  expiraEn: Date;
}

export interface OpcionesValidarSesion {
  /** false: comprobar sin contar como actividad (revalidación automática del tiempo real). */
  renovar?: boolean;
}

/**
 * CAPA SERVICE: ciclo de vida de sesiones (creación, validación deslizante y revocación).
 */
@Injectable()
export class SesionesService {
  private readonly oyentesRevocacion: Array<(sesionId: string) => void> = [];
  private readonly cachePorHash = new Map<string, { sesion: SesionConRelaciones; expiraCacheMs: number }>();

  constructor(
    private readonly sesiones: SesionesModel,
    private readonly config: ConfigService,
  ) {}

  obtenerMinutosSesion(): number {
    const valor = this.config.get<number>('MINUTOS_SESION');
    return typeof valor === 'number' && Number.isFinite(valor) && valor > 0
      ? valor
      : MINUTOS_SESION_POR_DEFECTO;
  }

  opcionesCookieSesion(): CookieOptions {
    const esProduccion = this.config.get<string>('NODE_ENV') === 'production';
    return {
      httpOnly: true,
      signed: true,
      sameSite: 'lax',
      secure: esProduccion,
      path: '/',
      ...dominioCookie(this.config.get<string>('COOKIE_DOMINIO')),
      maxAge: this.obtenerMinutosSesion() * 60_000,
    };
  }

  opcionesLimpiarCookieSesion(): CookieOptions {
    const esProduccion = this.config.get<string>('NODE_ENV') === 'production';
    return {
      httpOnly: true,
      signed: true,
      sameSite: 'lax',
      secure: esProduccion,
      path: '/',
      ...dominioCookie(this.config.get<string>('COOKIE_DOMINIO')),
    };
  }

  async crear(entrada: EntradaCrearSesion, ahora: Date = new Date()): Promise<ResultadoCrearSesion> {
    const token = generarTokenAleatorio();
    const hashToken = hashTokenSha256(token);
    const expiraEn = new Date(ahora.getTime() + this.obtenerMinutosSesion() * 60_000);

    const sesion = await this.sesiones.crear({
      usuario_id: entrada.usuarioId,
      sucursal_id: entrada.sucursalId,
      dispositivo_id: entrada.dispositivoId,
      hash_token: hashToken,
      metodo: entrada.metodo,
      version_sesion: entrada.versionSesion,
      ip: entrada.ip,
      agente_usuario: entrada.agenteUsuario,
      ultima_actividad_en: ahora,
      expira_en: expiraEn,
    });

    return { sesion, token };
  }

  /**
   * Valida un token de sesión con ventana deslizante.
   * Devuelve null si la sesión no existe, expiró, fue revocada, la versión cambió o el usuario está inactivo.
   */
  async validar(
    token: string,
    ahora: Date = new Date(),
    { renovar = true }: OpcionesValidarSesion = {},
  ): Promise<SesionValidada | null> {
    if (!token) return null;

    const hashToken = hashTokenSha256(token);
    const ahoraMs = ahora.getTime();
    let sesion: SesionConRelaciones | null = null;
    if (renovar && TTL_CACHE_SESION_MS > 0) {
      const cacheada = this.cachePorHash.get(hashToken);
      if (cacheada && cacheada.expiraCacheMs > ahoraMs) {
        sesion = cacheada.sesion;
      } else if (cacheada) {
        this.cachePorHash.delete(hashToken);
      }
    }
    if (!sesion) {
      sesion = await this.sesiones.buscarPorHashToken(hashToken);
      if (sesion && TTL_CACHE_SESION_MS > 0) {
        this.guardarEnCache(hashToken, sesion, ahoraMs);
      }
    }
    if (!sesion) return null;

    if (!this.esSesionVigente(sesion, ahora)) return null;

    const asignacionSucursal = this.resolverAsignacionActiva(sesion);
    if (
      sesion.sucursal_id &&
      !sesion.usuario.es_propietario &&
      !sesion.usuario.es_admin_plataforma &&
      !asignacionSucursal
    ) {
      return null;
    }

    const minutosSesion = this.obtenerMinutosSesion();
    let renovada = false;
    let expiraEn = sesion.expira_en;

    // Actualizar última actividad como máximo una vez por minuto (ventana deslizante)
    if (renovar && ahora.getTime() - sesion.ultima_actividad_en.getTime() >= INTERVALO_ACTUALIZACION_ACTIVIDAD_MS) {
      expiraEn = new Date(ahora.getTime() + minutosSesion * 60_000);
      await this.sesiones.actualizarActividad(sesion.id, ahora, expiraEn);
      renovada = true;
      if (TTL_CACHE_SESION_MS > 0) {
        this.guardarEnCache(hashToken, { ...sesion, ultima_actividad_en: ahora, expira_en: expiraEn }, ahoraMs);
      }
    }

    const permisos = this.construirMapaPermisos(asignacionSucursal);

    return {
      sesionId: sesion.id,
      usuarioId: sesion.usuario.id,
      organizacionId: sesion.usuario.organizacion_id,
      sucursalId: sesion.sucursal_id,
      dispositivoId: sesion.dispositivo_id,
      esPropietario: sesion.usuario.es_propietario,
      esAdminPlataforma: sesion.usuario.es_admin_plataforma,
      permisos,
      debeCambiarClave: sesion.usuario.debe_cambiar_clave,
      // Los administradores de plataforma no tienen organización
      organizacionActiva: !sesion.usuario.organizacion || sesion.usuario.organizacion.estado === 'ACTIVO',
      renovada,
      expiraEn,
    };
  }

  buscarMetodoPorId(sesionId: string): Promise<{ id: string; metodo: MetodoIngreso } | null> {
    return this.sesiones.buscarResumenPorId(sesionId);
  }

  async revocar(sesionId: string, ahora: Date = new Date()): Promise<void> {
    await this.sesiones.revocar(sesionId, ahora);
    for (const [hash, entrada] of this.cachePorHash.entries()) {
      if (entrada.sesion.id === sesionId) this.cachePorHash.delete(hash);
    }
    for (const oyente of this.oyentesRevocacion) oyente(sesionId);
  }

  private guardarEnCache(hashToken: string, sesion: SesionConRelaciones, ahoraMs: number): void {
    if (this.cachePorHash.size >= MAX_ENTRADAS_CACHE_SESION) {
      const primeraClave = this.cachePorHash.keys().next().value;
      if (primeraClave !== undefined) this.cachePorHash.delete(primeraClave);
    }
    this.cachePorHash.set(hashToken, { sesion, expiraCacheMs: ahoraMs + TTL_CACHE_SESION_MS });
  }

  /** Avisa cada vez que se revoca una sesión (el tiempo real corta sus sockets). */
  alRevocar(oyente: (sesionId: string) => void): void {
    this.oyentesRevocacion.push(oyente);
  }

  private esSesionVigente(sesion: SesionConRelaciones, ahora: Date): boolean {
    if (sesion.revocada_en !== null) return false;
    if (sesion.expira_en.getTime() <= ahora.getTime()) return false;

    const duracionMaximaMs = this.obtenerMinutosSesion() * 60_000;
    if (ahora.getTime() - sesion.ultima_actividad_en.getTime() >= duracionMaximaMs) {
      return false;
    }

    // El bloqueo por intentos fallidos solo frena ingresos nuevos: no corta sesiones ya abiertas
    if (sesion.usuario.estado !== 'ACTIVO' || sesion.usuario.eliminado_en !== null) return false;
    if (sesion.version_sesion !== sesion.usuario.version_sesion) return false;
    // El PIN solo vale en un dispositivo registrado (ADR-001)
    if (sesion.metodo === 'PIN' && !sesion.dispositivo_id) return false;

    if (sesion.sucursal_id) {
      if (!sesion.sucursal || sesion.sucursal.estado !== 'ACTIVO' || sesion.sucursal.eliminado_en !== null) {
        return false;
      }
      if (
        sesion.usuario.organizacion_id &&
        sesion.sucursal.organizacion_id !== sesion.usuario.organizacion_id
      ) {
        return false;
      }
    }

    if (sesion.dispositivo_id) {
      if (!sesion.dispositivo || sesion.dispositivo.estado !== 'ACTIVO') return false;
      if (sesion.sucursal_id && sesion.dispositivo.sucursal_id !== sesion.sucursal_id) return false;
    }

    return true;
  }

  private resolverAsignacionActiva(sesion: SesionConRelaciones) {
    if (!sesion.sucursal_id) return null;
    return (
      sesion.usuario.sucursales.find(
        (s) => s.sucursal_id === sesion.sucursal_id && s.estado === 'ACTIVO' && s.rol.estado === 'ACTIVO',
      ) ?? null
    );
  }

  private construirMapaPermisos(
    asignacion: ReturnType<SesionesService['resolverAsignacionActiva']>,
  ): Record<string, string> {
    const mapa: Record<string, string> = {};
    if (!asignacion) return mapa;
    for (const rp of asignacion.rol.permisos) {
      mapa[rp.permiso.codigo] = rp.valor && rp.valor.length > 0 ? rp.valor : 'true';
    }
    return mapa;
  }
}

function dominioCookie(dominio: string | undefined): { domain?: string } {
  return dominio ? { domain: dominio } : {};
}
