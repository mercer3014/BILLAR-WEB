import { Injectable } from '@nestjs/common';
import { PARAMETRO_MINUTOS_CORTESIA, PARAMETRO_TOLERANCIA_ARQUEO } from '@taco/shared';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const seleccionSucursal = {
  id: true,
  codigo: true,
  nombre: true,
  direccion: true,
  ciudad: true,
  telefono: true,
  municipio: true,
  zona_horaria: true,
  hora_corte_jornada: true,
  imagen_id: true,
  imagen: { select: { id: true, ruta: true } },
  parametros: {
    where: { clave: { in: [PARAMETRO_TOLERANCIA_ARQUEO, PARAMETRO_MINUTOS_CORTESIA] } },
    select: { clave: true, valor: true },
  },
} satisfies Prisma.SucursalSelect;

export type SucursalFila = Prisma.SucursalGetPayload<{ select: typeof seleccionSucursal }>;

export interface ArchivoFila {
  id: string;
  ruta: string;
  nombre_original: string | null;
}

/** Acceso a la sucursal de la sesión y sus parámetros. */
@Injectable()
export class SucursalesModel {
  constructor(private readonly db: PrismaService) {}

  buscar(organizacionId: string, sucursalId: string): Promise<SucursalFila | null> {
    return this.db.sucursal.findFirst({
      where: { id: sucursalId, organizacion_id: organizacionId, eliminado_en: null },
      select: seleccionSucursal,
    });
  }

  existeCodigo(organizacionId: string, codigo: string, excluirId: string): Promise<boolean> {
    return this.db.sucursal
      .count({ where: { organizacion_id: organizacionId, codigo, eliminado_en: null, NOT: { id: excluirId } } })
      .then((n) => n > 0);
  }

  existeImagen(organizacionId: string, imagenId: string): Promise<boolean> {
    return this.db.archivo
      .count({ where: { id: imagenId, organizacion_id: organizacionId, tipo_mime: { startsWith: 'image/' } } })
      .then((n) => n > 0);
  }

  listarImagenes(organizacionId: string): Promise<ArchivoFila[]> {
    return this.db.archivo.findMany({
      where: { organizacion_id: organizacionId, tipo_mime: { startsWith: 'image/' } },
      select: { id: true, ruta: true, nombre_original: true },
      orderBy: [{ creado_en: 'asc' }, { ruta: 'asc' }],
      take: 100,
    });
  }

  /** Datos y parámetros en una sola transacción. */
  async guardar(
    sucursalId: string,
    datos: Prisma.SucursalUncheckedUpdateInput,
    parametros: Array<{ clave: string; valor: number }>,
  ): Promise<void> {
    await this.db.$transaction([
      this.db.sucursal.update({ where: { id: sucursalId }, data: datos }),
      ...parametros.map(({ clave, valor }) =>
        this.db.parametroSucursal.upsert({
          where: { sucursal_id_clave: { sucursal_id: sucursalId, clave } },
          create: { sucursal_id: sucursalId, clave, valor },
          update: { valor },
        }),
      ),
    ]);
  }
}
