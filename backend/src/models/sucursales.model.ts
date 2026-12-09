import { Injectable } from '@nestjs/common';
import { PARAMETRO_MINUTOS_CORTESIA, PARAMETRO_TOLERANCIA_ARQUEO, type DatosSucursal } from '@taco/shared';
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
  parametros: {
    where: { clave: { in: [PARAMETRO_TOLERANCIA_ARQUEO, PARAMETRO_MINUTOS_CORTESIA] } },
    select: { clave: true, valor: true },
  },
} satisfies Prisma.SucursalSelect;

export type SucursalFila = Prisma.SucursalGetPayload<{ select: typeof seleccionSucursal }>;

/** Logo y nombre comercial de la organización. */
export interface MarcaFila {
  nombre_comercial: string;
  logo: { id: string; ruta: string } | null;
}

/** Lo que se crea junto con la sucursal, en la misma transacción. */
export interface AltaSucursal extends DatosSucursal {
  toleranciaArqueo: number;
  /** "HH:mm" */
  corteJornada: string;
  zonaHoraria: string | null;
  zonaNombre: string;
  cajaCodigo: string;
  cajaNombre: string;
  rolNombre: string;
  correlativos: readonly ('CUENTA' | 'TICKET' | 'TURNO' | 'COMPRA')[];
  ticket: {
    anchoPapel: 'MM80';
    mostrarDocumento: boolean;
    abrirGaveta: boolean;
    imprimirAlCobrar: boolean;
  };
}

export interface SucursalDatosFila {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  ciudad: string | null;
  telefono: string | null;
}

export interface FilaResumenSucursal extends SucursalDatosFila {
  ventasHoy: number;
  mesasEnUso: number;
  mesasTotal: number;
  efectivoEnCaja: number;
  porCobrar: number;
  cajaAbierta: { codigo: string; nombre: string; cajero: string } | null;
}

export type ResultadoAlta =
  | { ok: true; sucursal: SucursalDatosFila }
  | { ok: false; motivo: 'CODIGO_DUPLICADO' | 'SIN_ROL_DUENO' };

export type ResultadoDatos =
  | { ok: true; antes: SucursalDatosFila; despues: SucursalDatosFila }
  | { ok: false; motivo: 'NO_ENCONTRADA' | 'CODIGO_DUPLICADO' };

export type ResultadoDesactivar =
  | { ok: true; antes: SucursalDatosFila }
  | { ok: false; motivo: 'NO_ENCONTRADA' | 'ULTIMA_ACTIVA' | 'TURNO_ABIERTO' | 'CUENTAS_ABIERTAS' };

/** Acceso a la sucursal de la sesión, al listado de la organización y al alta. */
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

  leerMarca(organizacionId: string): Promise<MarcaFila | null> {
    return this.db.organizacion.findFirst({
      where: { id: organizacionId },
      select: { nombre_comercial: true, logo: { select: { id: true, ruta: true } } },
    });
  }

  async guardarMarca(organizacionId: string, nombreComercial: string, logoId: string | null): Promise<void> {
    await this.db.organizacion.update({
      where: { id: organizacionId },
      data: { nombre_comercial: nombreComercial, logo_id: logoId },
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

  /**
   * Una sola lectura de las sucursales activas de la organización, con ventas del día
   * operativo, mesas, efectivo del turno abierto y el saldo guardado de las cuentas
   * abiertas (el reloj de la mesa lo calcula el salón, no este listado).
   * El id de sucursal no viene del cliente: se filtra por la organización de la sesión.
   */
  async resumen(organizacionId: string): Promise<FilaResumenSucursal[]> {
    const filas = await this.db.$queryRaw<FilaResumenSql[]>`
      SELECT
        s.id,
        s.codigo,
        s.nombre,
        s.direccion,
        s.ciudad,
        s.telefono,
        (COALESCE(v.ventas, 0))::text AS ventas_hoy,
        (COALESCE(m.en_uso, 0))::int AS mesas_en_uso,
        (COALESCE(m.total, 0))::int AS mesas_total,
        (COALESCE(e.efectivo, 0))::text AS efectivo,
        (COALESCE(pc.por_cobrar, 0))::text AS por_cobrar,
        ca.caja_codigo,
        ca.caja_nombre,
        ca.cajero
      FROM sucursal s
      LEFT JOIN (
        SELECT p.sucursal_id, SUM(p.monto) AS ventas
        FROM pago p
        JOIN jornada j ON j.id = p.jornada_id
        JOIN sucursal sx ON sx.id = p.sucursal_id
        WHERE sx.organizacion_id = ${organizacionId}::uuid
          AND p.estado IN ('CONFIRMADO', 'PENDIENTE')
          AND j.fecha_operativa = (
            (timezone(sx.zona_horaria, now()))::date
            - CASE
                WHEN (timezone(sx.zona_horaria, now()))::time < sx.hora_corte_jornada THEN 1
                ELSE 0
              END
          )
        GROUP BY p.sucursal_id
      ) v ON v.sucursal_id = s.id
      LEFT JOIN (
        SELECT
          ms.sucursal_id,
          (COUNT(*) FILTER (WHERE ms.estado_fisico = 'ACTIVA'))::int AS total,
          (COUNT(*) FILTER (
            WHERE ms.estado_fisico = 'ACTIVA' AND (
              EXISTS (
                SELECT 1 FROM cuenta c
                WHERE c.mesa_id = ms.id AND c.sucursal_id = ms.sucursal_id AND c.estado = 'ABIERTA'
              )
              OR EXISTS (
                SELECT 1 FROM sesion_mesa sm
                WHERE sm.mesa_id = ms.id
                  AND sm.sucursal_id = ms.sucursal_id
                  AND sm.estado IN ('EN_JUEGO', 'PAUSADA')
              )
            )
          ))::int AS en_uso
        FROM mesa ms
        JOIN sucursal sx ON sx.id = ms.sucursal_id
        WHERE sx.organizacion_id = ${organizacionId}::uuid
          AND ms.eliminado_en IS NULL
        GROUP BY ms.sucursal_id
      ) m ON m.sucursal_id = s.id
      LEFT JOIN (
        SELECT
          t.sucursal_id,
          SUM(
            t.fondo_inicial
            + COALESCE((
                SELECT SUM(pg.monto)
                FROM pago pg
                JOIN metodo_pago mp ON mp.id = pg.metodo_pago_id
                WHERE pg.turno_id = t.id
                  AND pg.sucursal_id = t.sucursal_id
                  AND pg.estado = 'CONFIRMADO'
                  AND mp.afecta_efectivo = true
              ), 0)
            + COALESCE((
                SELECT SUM(CASE WHEN mc.direccion = 'ENTRADA' THEN mc.monto ELSE -mc.monto END)
                FROM movimiento_caja mc
                WHERE mc.turno_id = t.id
                  AND mc.caja_id = t.caja_id
                  AND mc.sucursal_id = t.sucursal_id
                  AND mc.estado = 'REGISTRADO'
                  AND mc.origen = 'CAJA'
              ), 0)
          ) AS efectivo
        FROM turno_caja t
        JOIN sucursal sx ON sx.id = t.sucursal_id
        WHERE sx.organizacion_id = ${organizacionId}::uuid
          AND t.estado IN ('ABIERTO', 'EN_ARQUEO')
        GROUP BY t.sucursal_id
      ) e ON e.sucursal_id = s.id
      LEFT JOIN (
        SELECT c.sucursal_id, SUM(c.saldo) AS por_cobrar
        FROM cuenta c
        JOIN sucursal sx ON sx.id = c.sucursal_id
        WHERE sx.organizacion_id = ${organizacionId}::uuid
          AND c.estado = 'ABIERTA'
        GROUP BY c.sucursal_id
      ) pc ON pc.sucursal_id = s.id
      LEFT JOIN (
        SELECT DISTINCT ON (t.sucursal_id)
          t.sucursal_id,
          cj.codigo AS caja_codigo,
          cj.nombre AS caja_nombre,
          btrim(concat_ws(' ', pe.nombres, pe.apellidos)) AS cajero
        FROM turno_caja t
        JOIN caja cj ON cj.id = t.caja_id
        JOIN usuario u ON u.id = t.cajero_id
        JOIN persona pe ON pe.id = u.persona_id
        JOIN sucursal sx ON sx.id = t.sucursal_id
        WHERE sx.organizacion_id = ${organizacionId}::uuid
          AND t.estado IN ('ABIERTO', 'EN_ARQUEO')
        ORDER BY t.sucursal_id, CASE WHEN cj.tipo = 'MOSTRADOR' THEN 0 ELSE 1 END, t.abierto_en DESC
      ) ca ON ca.sucursal_id = s.id
      WHERE s.organizacion_id = ${organizacionId}::uuid
        AND s.eliminado_en IS NULL
        AND s.estado = 'ACTIVO'
      ORDER BY s.codigo ASC, s.nombre ASC
    `;

    return filas.map((f) => ({
      id: f.id,
      codigo: f.codigo,
      nombre: f.nombre,
      direccion: f.direccion,
      ciudad: f.ciudad,
      telefono: f.telefono,
      ventasHoy: aMonto(f.ventas_hoy),
      mesasEnUso: aEntero(f.mesas_en_uso),
      mesasTotal: aEntero(f.mesas_total),
      efectivoEnCaja: aMonto(f.efectivo),
      porCobrar: aMonto(f.por_cobrar),
      cajaAbierta: f.caja_codigo
        ? {
            codigo: f.caja_codigo,
            nombre: f.caja_nombre ?? 'Caja',
            cajero: f.cajero && f.cajero.length > 0 ? f.cajero : 'Cajero',
          }
        : null,
    }));
  }

  /**
   * Alta atómica: sucursal, caja de mostrador, parámetros, ticket, correlativos,
   * zona General y rol Dueño del creador. La organización queda bloqueada para
   * que dos altas no repitan el código.
   */
  async crearCompleta(organizacionId: string, usuarioId: string, alta: AltaSucursal): Promise<ResultadoAlta> {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organizacion WHERE id = ${organizacionId}::uuid FOR NO KEY UPDATE`;

      const duplicado = await tx.sucursal.count({
        where: { organizacion_id: organizacionId, codigo: alta.codigo, eliminado_en: null },
      });
      if (duplicado > 0) return { ok: false, motivo: 'CODIGO_DUPLICADO' };

      const org = await tx.organizacion.findFirst({
        where: { id: organizacionId },
        select: { nombre_comercial: true, zona_horaria: true },
      });
      if (!org) throw new Error('Organización no encontrada');

      const rol = await tx.rol.findFirst({
        where: { organizacion_id: organizacionId, nombre: alta.rolNombre, es_sistema: true, estado: 'ACTIVO' },
        select: { id: true },
      });
      if (!rol) return { ok: false, motivo: 'SIN_ROL_DUENO' };

      const sucursal = await tx.sucursal.create({
        data: {
          organizacion_id: organizacionId,
          codigo: alta.codigo,
          nombre: alta.nombre,
          direccion: alta.direccion,
          ciudad: alta.ciudad,
          telefono: alta.telefono,
          zona_horaria: alta.zonaHoraria ?? org.zona_horaria,
          hora_corte_jornada: horaCorte(alta.corteJornada),
          tolerancia_arqueo: alta.toleranciaArqueo,
          estado: 'ACTIVO',
        },
        select: { id: true, codigo: true, nombre: true, direccion: true, ciudad: true, telefono: true },
      });

      await tx.caja.create({
        data: {
          sucursal_id: sucursal.id,
          codigo: alta.cajaCodigo,
          nombre: alta.cajaNombre,
          tipo: 'MOSTRADOR',
        },
      });
      await tx.parametroSucursal.create({
        data: {
          sucursal_id: sucursal.id,
          clave: PARAMETRO_TOLERANCIA_ARQUEO,
          valor: alta.toleranciaArqueo,
        },
      });
      await tx.configuracionTicket.create({
        data: {
          sucursal_id: sucursal.id,
          ancho_papel: alta.ticket.anchoPapel,
          nombre_negocio: org.nombre_comercial.slice(0, 120),
          mostrar_documento: alta.ticket.mostrarDocumento,
          abrir_gaveta: alta.ticket.abrirGaveta,
          imprimir_al_cobrar: alta.ticket.imprimirAlCobrar,
        },
      });
      await tx.correlativo.createMany({
        data: alta.correlativos.map((tipo) => ({
          sucursal_id: sucursal.id,
          tipo,
          ultimo_numero: 0,
        })),
      });
      await tx.zona.create({
        data: { sucursal_id: sucursal.id, nombre: alta.zonaNombre, orden: 0 },
      });
      await tx.usuarioSucursal.create({
        data: { usuario_id: usuarioId, sucursal_id: sucursal.id, rol_id: rol.id },
      });

      return { ok: true, sucursal };
    });
  }

  /** Edita los datos de una sucursal de la organización. El id se comprueba contra la organización. */
  async actualizarDatos(organizacionId: string, sucursalId: string, datos: DatosSucursal): Promise<ResultadoDatos> {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organizacion WHERE id = ${organizacionId}::uuid FOR NO KEY UPDATE`;
      const antes = await tx.sucursal.findFirst({
        where: { id: sucursalId, organizacion_id: organizacionId, eliminado_en: null, estado: 'ACTIVO' },
        select: seleccionDatos,
      });
      if (!antes) return { ok: false, motivo: 'NO_ENCONTRADA' };

      if (datos.codigo !== antes.codigo) {
        const duplicado = await tx.sucursal.count({
          where: {
            organizacion_id: organizacionId,
            codigo: datos.codigo,
            eliminado_en: null,
            NOT: { id: sucursalId },
          },
        });
        if (duplicado > 0) return { ok: false, motivo: 'CODIGO_DUPLICADO' };
      }

      const despues = await tx.sucursal.update({
        where: { id: sucursalId },
        data: {
          codigo: datos.codigo,
          nombre: datos.nombre,
          direccion: datos.direccion,
          ciudad: datos.ciudad,
          telefono: datos.telefono,
        },
        select: seleccionDatos,
      });
      return { ok: true, antes, despues };
    });
  }

  /**
   * Pasa la sucursal a inactiva. No borra historial.
   * Rechaza si es la última activa, si hay turno abierto (o en arqueo) o cuentas abiertas.
   */
  async desactivar(organizacionId: string, sucursalId: string): Promise<ResultadoDesactivar> {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organizacion WHERE id = ${organizacionId}::uuid FOR NO KEY UPDATE`;
      const antes = await tx.sucursal.findFirst({
        where: { id: sucursalId, organizacion_id: organizacionId, eliminado_en: null, estado: 'ACTIVO' },
        select: seleccionDatos,
      });
      if (!antes) return { ok: false, motivo: 'NO_ENCONTRADA' };

      const activas = await tx.sucursal.count({
        where: { organizacion_id: organizacionId, estado: 'ACTIVO', eliminado_en: null },
      });
      if (activas <= 1) return { ok: false, motivo: 'ULTIMA_ACTIVA' };

      const turnoAbierto = await tx.turnoCaja.count({
        where: { sucursal_id: sucursalId, estado: { in: ['ABIERTO', 'EN_ARQUEO'] } },
      });
      if (turnoAbierto > 0) return { ok: false, motivo: 'TURNO_ABIERTO' };

      const cuentasAbiertas = await tx.cuenta.count({
        where: { sucursal_id: sucursalId, estado: 'ABIERTA' },
      });
      if (cuentasAbiertas > 0) return { ok: false, motivo: 'CUENTAS_ABIERTAS' };

      await tx.sucursal.update({ where: { id: sucursalId }, data: { estado: 'INACTIVO' } });
      return { ok: true, antes };
    });
  }
}

const seleccionDatos = {
  id: true,
  codigo: true,
  nombre: true,
  direccion: true,
  ciudad: true,
  telefono: true,
} satisfies Prisma.SucursalSelect;

interface FilaResumenSql {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  ciudad: string | null;
  telefono: string | null;
  ventas_hoy: string | number | null;
  mesas_en_uso: number | null;
  mesas_total: number | null;
  efectivo: string | number | null;
  por_cobrar: string | number | null;
  caja_codigo: string | null;
  caja_nombre: string | null;
  cajero: string | null;
}

function horaCorte(hhmm: string): Date {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

function aMonto(valor: string | number | null): number {
  const n = typeof valor === 'number' ? valor : Number(valor ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function aEntero(valor: number | null): number {
  const n = Number(valor ?? 0);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}
