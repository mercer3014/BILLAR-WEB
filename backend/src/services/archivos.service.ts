import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  tienePermiso,
  type ArchivoListado,
  type ArchivoSubido,
  type ListarArchivos,
  type UsoArchivo,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { ArchivosModel, type ArchivoFila } from '../models/archivos.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { tipoImagenPorBytes } from '../utils/imagen-bytes.js';
import { procesarImagen } from '../utils/procesar-imagen.js';
import { urlArchivo } from '../utils/url-archivo.js';

const MAX_BYTES = 5 * 1024 * 1024;
// `private`: la foto exige sesión; ningún CDN intermedio (p. ej. el proxy de Vercel) debe guardarla
const CACHE_UN_ANIO = 'private, max-age=31536000, immutable';

const PERMISO_POR_USO: Record<UsoArchivo, string> = {
  producto: 'productos.editar',
  mesa: 'mesas.editar',
  sucursal: 'configuracion.editar',
};

interface ArchivoSubida {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

/** CAPA SERVICE: validar, guardar y servir imágenes de la organización. */
@Injectable()
export class ArchivosService {
  private readonly carpeta: string;

  constructor(
    private readonly archivos: ArchivosModel,
    private readonly config: ConfigService,
  ) {
    this.carpeta = resolve(process.cwd(), this.config.getOrThrow<string>('DIRECTORIO_SUBIDAS'));
  }

  async subir(ctx: ContextoSolicitud, uso: UsoArchivo, archivo: ArchivoSubida | undefined): Promise<ArchivoSubido> {
    this.exigirPermiso(ctx, uso);
    if (!archivo?.buffer?.length) {
      throw new ErrorNegocio('ARCHIVO_REQUERIDO', 'Adjunta una imagen.', HttpStatus.BAD_REQUEST);
    }
    if (archivo.size > MAX_BYTES || archivo.buffer.length > MAX_BYTES) {
      throw new ErrorNegocio('ARCHIVO_GRANDE', 'La imagen no puede superar 5 MB.', HttpStatus.PAYLOAD_TOO_LARGE);
    }

    const tipoReal = tipoImagenPorBytes(archivo.buffer);
    if (!tipoReal) {
      throw new ErrorNegocio('IMAGEN_INVALIDA', 'Solo se aceptan imágenes JPEG, PNG o WebP.', HttpStatus.BAD_REQUEST);
    }

    const hash = createHash('sha256').update(archivo.buffer).digest('hex');
    const existente = await this.archivos.buscarPorHash(ctx.organizacionId, hash);
    if (existente) return aArchivoSubido(existente);

    const procesada = await procesarImagen(archivo.buffer, tipoReal);
    const id = randomUUID();
    const relativo = `${ctx.organizacionId}/${id}.webp`;
    const absoluto = join(this.carpeta, relativo);
    await mkdir(dirname(absoluto), { recursive: true });
    await writeFile(absoluto, procesada.buffer);

    const fila = await this.archivos.crear({
      id,
      organizacion_id: ctx.organizacionId,
      ruta: relativo.replace(/\\/g, '/'),
      nombre_original: nombreSeguro(archivo.originalname),
      tipo_mime: procesada.mime,
      tamano_bytes: procesada.buffer.length,
      ancho: procesada.ancho,
      alto: procesada.alto,
      hash_sha256: hash,
      subido_por_id: ctx.usuarioId,
    });
    return aArchivoSubido(fila);
  }

  async listar(ctx: ContextoSolicitud, filtro: ListarArchivos): Promise<ArchivoListado[]> {
    this.exigirPermiso(ctx, filtro.uso);
    const filas = await this.archivos.listarImagenes(ctx.organizacionId);
    return filas.map((f) => ({
      id: f.id,
      ruta: f.ruta,
      imagenUrl: rutaMostrar(f),
      nombreOriginal: f.nombre_original,
      creadoEn: f.creado_en.toISOString(),
    }));
  }

  async servir(ctx: ContextoSolicitud, id: string): Promise<{ rutaAbsoluta: string; tipoMime: string; cache: string }> {
    const fila = await this.archivos.buscarPorId(ctx.organizacionId, id);
    if (!fila) throw new NoEncontrado('El archivo');
    const absoluto = join(this.carpeta, fila.ruta);
    return { rutaAbsoluta: absoluto, tipoMime: fila.tipo_mime, cache: CACHE_UN_ANIO };
  }

  private exigirPermiso(ctx: ContextoSolicitud, uso: UsoArchivo): void {
    const codigo = PERMISO_POR_USO[uso];
    if (!ctx.esPropietario && !tienePermiso(ctx.permisos, codigo)) {
      throw new ErrorNegocio('SIN_PERMISO', 'No tienes permiso para esta acción.', HttpStatus.FORBIDDEN);
    }
  }

}

function nombreSeguro(nombre: string): string | null {
  const base = nombre.replace(/[^\p{L}\p{N}._ -]/gu, '').trim().slice(0, 120);
  return base.length > 0 ? base : null;
}

function rutaMostrar(f: ArchivoFila): string {
  if (f.ruta.startsWith('/demo/')) return f.ruta;
  return urlArchivo(f.id);
}

function aArchivoSubido(f: ArchivoFila): ArchivoSubido {
  return {
    id: f.id,
    tipoMime: f.tipo_mime,
    tamanoBytes: f.tamano_bytes,
    ancho: f.ancho,
    alto: f.alto,
    ruta: f.ruta,
    imagenUrl: rutaMostrar(f),
    nombreOriginal: f.nombre_original,
    creadoEn: f.creado_en.toISOString(),
  };
}