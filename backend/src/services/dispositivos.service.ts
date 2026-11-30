import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';
import { NoEncontrado } from '../errors/error-negocio.js';
import type { TipoDispositivo } from '../generated/prisma/client.js';
import { DispositivosModel, type DispositivoFila } from '../models/dispositivos.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import { generarTokenAleatorio, hashTokenSha256 } from './sesiones.service.js';

const DIAS_COOKIE_DISPOSITIVO = 400;
const MS_COOKIE_DISPOSITIVO = DIAS_COOKIE_DISPOSITIVO * 24 * 60 * 60 * 1000;

export interface EntradaRegistrarDispositivo {
  nombre: string;
  tipo: TipoDispositivo;
}

export interface DispositivoRespuesta {
  id: string;
  nombre: string;
  tipo: TipoDispositivo;
  estado: DispositivoFila['estado'];
  ultimoUsoEn: string | null;
  creadoEn: string;
  registradoPor: string | null;
}

export interface ResultadoRegistrarDispositivo {
  dispositivo: DispositivoRespuesta;
  token: string;
}

/**
 * CAPA SERVICE: registro, listado y revocación de dispositivos confiables por sucursal.
 * El token en claro solo se entrega al controller para escribir la cookie firmada;
 * en la base se almacena exclusivamente su SHA-256.
 */
@Injectable()
export class DispositivosService {
  constructor(
    private readonly dispositivos: DispositivosModel,
    private readonly bitacora: BitacoraService,
    private readonly config: ConfigService,
  ) {}

  opcionesCookieDispositivo(): CookieOptions {
    const esProduccion = this.config.get<string>('NODE_ENV') === 'production';
    return {
      httpOnly: true,
      signed: true,
      sameSite: 'lax',
      secure: esProduccion,
      path: '/',
      ...dominioCookie(this.config.get<string>('COOKIE_DOMINIO')),
      maxAge: MS_COOKIE_DISPOSITIVO,
    };
  }

  async listar(ctx: ContextoSolicitud): Promise<DispositivoRespuesta[]> {
    const filas = await this.dispositivos.listar(ctx.sucursalId);
    return filas.map(mapearDispositivo);
  }

  async registrar(
    ctx: ContextoSolicitud,
    datos: EntradaRegistrarDispositivo,
  ): Promise<ResultadoRegistrarDispositivo> {
    const token = generarTokenAleatorio();
    const hashToken = hashTokenSha256(token);

    const fila = await this.dispositivos.crear({
      sucursal_id: ctx.sucursalId,
      nombre: datos.nombre,
      tipo: datos.tipo,
      hash_token: hashToken,
      registrado_por: ctx.usuarioId,
    });

    const dispositivo = mapearDispositivo(fila);

    await this.bitacora.registrar(ctx, {
      modulo: 'dispositivos',
      accion: 'registrar',
      entidad: 'dispositivo',
      entidad_id: fila.id,
      descripcion: `Dispositivo registrado: ${fila.nombre} (${fila.tipo})`,
      datos_despues: {
        id: fila.id,
        nombre: fila.nombre,
        tipo: fila.tipo,
        estado: fila.estado,
      },
    });

    return { dispositivo, token };
  }

  async revocar(ctx: ContextoSolicitud, id: string): Promise<void> {
    const antes = await this.dispositivos.buscarPorId(ctx.sucursalId, id);
    if (!antes) throw new NoEncontrado('El dispositivo');

    const despues = await this.dispositivos.revocar(ctx.sucursalId, id);
    if (!despues) throw new NoEncontrado('El dispositivo');

    await this.bitacora.registrar(ctx, {
      modulo: 'dispositivos',
      accion: 'revocar',
      entidad: 'dispositivo',
      entidad_id: id,
      descripcion: `Dispositivo revocado: ${antes.nombre}`,
      datos_antes: {
        id: antes.id,
        nombre: antes.nombre,
        tipo: antes.tipo,
        estado: antes.estado,
      },
      datos_despues: {
        id: despues.id,
        nombre: despues.nombre,
        tipo: despues.tipo,
        estado: despues.estado,
      },
    });
  }
}

function mapearDispositivo(fila: DispositivoFila): DispositivoRespuesta {
  return {
    id: fila.id,
    nombre: fila.nombre,
    tipo: fila.tipo,
    estado: fila.estado,
    ultimoUsoEn: fila.ultimo_uso_en ? fila.ultimo_uso_en.toISOString() : null,
    creadoEn: fila.creado_en.toISOString(),
    registradoPor: fila.registrado_por,
  };
}

function dominioCookie(dominio: string | undefined): { domain?: string } {
  return dominio ? { domain: dominio } : {};
}
