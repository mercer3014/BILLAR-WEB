import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

export interface ArchivoFila {
  id: string;
  organizacion_id: string;
  ruta: string;
  nombre_original: string | null;
  tipo_mime: string;
  tamano_bytes: number;
  ancho: number | null;
  alto: number | null;
  hash_sha256: string;
  creado_en: Date;
}

export interface CrearArchivoDatos {
  id?: string;
  organizacion_id: string;
  ruta: string;
  nombre_original: string | null;
  tipo_mime: string;
  tamano_bytes: number;
  ancho: number | null;
  alto: number | null;
  hash_sha256: string;
  subido_por_id: string | null;
}

/** CAPA MODEL: tabla `archivo`, solo de la organización. */
@Injectable()
export class ArchivosModel {
  constructor(private readonly db: PrismaService) {}

  buscarPorId(organizacionId: string, id: string): Promise<ArchivoFila | null> {
    return this.db.archivo.findFirst({
      where: { id, organizacion_id: organizacionId },
      select: filaArchivo,
    });
  }

  buscarPorHash(organizacionId: string, hash: string): Promise<ArchivoFila | null> {
    return this.db.archivo.findFirst({
      where: { organizacion_id: organizacionId, hash_sha256: hash },
      select: filaArchivo,
    });
  }

  listarImagenes(organizacionId: string): Promise<ArchivoFila[]> {
    return this.db.archivo.findMany({
      where: { organizacion_id: organizacionId, tipo_mime: { startsWith: 'image/' } },
      orderBy: { creado_en: 'desc' },
      take: 120,
      select: filaArchivo,
    });
  }

  crear(datos: CrearArchivoDatos): Promise<ArchivoFila> {
    return this.db.archivo.create({
      data: datos,
      select: filaArchivo,
    });
  }
}

const filaArchivo = {
  id: true,
  organizacion_id: true,
  ruta: true,
  nombre_original: true,
  tipo_mime: true,
  tamano_bytes: true,
  ancho: true,
  alto: true,
  hash_sha256: true,
  creado_en: true,
} as const;