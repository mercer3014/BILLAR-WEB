import { Injectable } from '@nestjs/common';
import { instanteEnZona, tienePermiso, type EntradaBitacora, type FiltrosBitacora, type OpcionesBitacora } from '@taco/shared';
import { SucursalesModel } from '../models/sucursales.model.js';
import { BitacoraModel, type BitacoraEntradaFila, type FiltrosBitacoraDatos } from '../models/bitacora.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { NoEncontrado } from '../errors/error-negocio.js';

const CAMPOS_SENSIBLES_CAJA = new Set([
  'monto',
  'esperado',
  'efectivo',
  'diferencia',
  'total',
  'saldo',
  'fondo',
  'esperadoEfectivo',
  'montoEsperado',
]);

export interface ListadoBitacora {
  datos: EntradaBitacora[];
  total: number;
  pagina: number;
  porPagina: number;
}

/** Consulta de la bitácora (separado del registro inmutable). */
@Injectable()
export class BitacoraConsultaService {
  constructor(
    private readonly bitacora: BitacoraModel,
    private readonly sucursales: SucursalesModel,
  ) {}

  async listar(ctx: ContextoSolicitud, f: FiltrosBitacora): Promise<ListadoBitacora> {
    const filtros = await this.aFiltrosDatos(ctx, f);
    const { filas, total } = await this.bitacora.listarPaginado(filtros);
    const verEsperado = ctx.esPropietario || tienePermiso(ctx.permisos, 'caja.ver_esperado');
    return {
      datos: filas.map((fila) => aEntrada(fila, verEsperado)),
      total,
      pagina: f.pagina,
      porPagina: f.porPagina,
    };
  }

  async opciones(ctx: ContextoSolicitud, f: { desde?: string; hasta?: string }): Promise<OpcionesBitacora> {
    const base = await this.aFiltrosDatos(ctx, { ...f, pagina: 1, porPagina: 1 });
    return this.bitacora.opciones({
      organizacionId: base.organizacionId,
      soloSucursalId: base.soloSucursalId,
      fechaDesde: base.fechaDesde,
      fechaHastaExclusiva: base.fechaHastaExclusiva,
    });
  }

  private async aFiltrosDatos(ctx: ContextoSolicitud, f: FiltrosBitacora): Promise<FiltrosBitacoraDatos> {
    const sucursal = await this.sucursales.buscar(ctx.organizacionId, ctx.sucursalId);
    if (!sucursal) throw new NoEncontrado('La sucursal');

    const alcance = ctx.permisos['bitacora.ver'] ?? 'false';
    const soloSucursal =
      !ctx.esPropietario && alcance !== 'TODAS' ? ctx.sucursalId : null;

    return {
      organizacionId: ctx.organizacionId,
      soloSucursalId: soloSucursal,
      usuarioId: f.usuarioId,
      modulo: f.modulo,
      accion: f.accion,
      entidad: f.entidad,
      buscar: f.buscar || undefined,
      fechaDesde: f.desde ? instanteEnZona(f.desde, 0, sucursal.zona_horaria) : undefined,
      fechaHastaExclusiva: f.hasta ? instanteEnZona(f.hasta, 24 * 60, sucursal.zona_horaria) : undefined,
      pagina: f.pagina,
      porPagina: f.porPagina,
    };
  }
}

export function aEntrada(fila: BitacoraEntradaFila, verEsperado: boolean): EntradaBitacora {
  const usuario = fila.usuario;
  const nombreUsuario = usuario
    ? [usuario.persona.nombres, usuario.persona.apellidos].filter(Boolean).join(' ').trim() || null
    : null;
  const ocultarCaja = fila.entidad === 'movimiento_caja' && !verEsperado;
  return {
    id: fila.id,
    fecha: fila.fecha.toISOString(),
    usuario: nombreUsuario,
    modulo: fila.modulo,
    accion: fila.accion,
    entidad: fila.entidad,
    entidadId: fila.entidad_id,
    descripcion: fila.descripcion,
    datosAntes: ocultarCaja ? redactarJson(fila.datos_antes) : fila.datos_antes,
    datosDespues: ocultarCaja ? redactarJson(fila.datos_despues) : fila.datos_despues,
    ip: fila.ip,
    sucursal: fila.sucursal?.nombre ?? null,
    dispositivo: fila.agente_usuario,
  };
}

function redactarJson(valor: unknown): unknown {
  if (valor === null || valor === undefined) return valor;
  if (Array.isArray(valor)) return valor.map(redactarJson);
  if (typeof valor !== 'object') return valor;
  const resultado: Record<string, unknown> = {};
  for (const [clave, contenido] of Object.entries(valor as Record<string, unknown>)) {
    resultado[clave] = CAMPOS_SENSIBLES_CAJA.has(clave) ? null : redactarJson(contenido);
  }
  return resultado;
}