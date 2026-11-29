import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_SALON,
  PARAMETRO_MINUTOS_CORTESIA,
  PARAMETRO_TOLERANCIA_ARQUEO,
  TOLERANCIA_ARQUEO_POR_DEFECTO,
  type ActualizarSucursal,
  type FotoDisponible,
  type SucursalDetalle,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { SucursalesModel, type SucursalFila } from '../models/sucursales.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { urlImagenProducto } from '../utils/url-archivo.js';
import { BitacoraService } from './bitacora.service.js';

/**
 * CAPA SERVICE: datos, foto y parámetros de la sucursal de la sesión. Solo el propietario.
 * Para editar otra sucursal se cambia de sucursal: el cliente nunca envía su id.
 */
@Injectable()
export class SucursalesService {
  constructor(
    private readonly sucursales: SucursalesModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async obtener(ctx: ContextoSolicitud): Promise<SucursalDetalle> {
    exigirPropietario(ctx);
    return aDetalle(await this.leer(ctx));
  }

  async fotos(ctx: ContextoSolicitud): Promise<FotoDisponible[]> {
    exigirPropietario(ctx);
    const filas = await this.sucursales.listarImagenes(ctx.organizacionId);
    return filas.map((f) => ({ id: f.id, ruta: f.ruta, nombre: f.nombre_original }));
  }

  async actualizar(ctx: ContextoSolicitud, d: ActualizarSucursal): Promise<SucursalDetalle> {
    exigirPropietario(ctx);
    const antes = aDetalle(await this.leer(ctx));

    if (d.codigo !== antes.codigo && (await this.sucursales.existeCodigo(ctx.organizacionId, d.codigo, ctx.sucursalId))) {
      throw new ErrorNegocio('CODIGO_DUPLICADO', `Ya existe una sucursal con el código ${d.codigo}.`, HttpStatus.CONFLICT);
    }
    if (d.imagenId && !(await this.sucursales.existeImagen(ctx.organizacionId, d.imagenId))) {
      throw new ErrorNegocio('REFERENCIA_INVALIDA', 'La imagen no existe.', HttpStatus.UNPROCESSABLE_ENTITY);
    }

    await this.sucursales.guardar(
      ctx.sucursalId,
      {
        codigo: d.codigo,
        nombre: d.nombre,
        direccion: d.direccion,
        ciudad: d.ciudad,
        telefono: d.telefono,
        municipio: d.municipio,
        imagen_id: d.imagenId,
        // Caja y salón leen el corte de la columna; el arqueo lee la tolerancia del parámetro
        hora_corte_jornada: new Date(`1970-01-01T${d.corteJornada}:00.000Z`),
        tolerancia_arqueo: d.toleranciaArqueo,
      },
      [
        { clave: PARAMETRO_TOLERANCIA_ARQUEO, valor: d.toleranciaArqueo },
        { clave: PARAMETRO_MINUTOS_CORTESIA, valor: d.minutosCortesia },
      ],
    );

    const despues = aDetalle(await this.leer(ctx));
    await this.bitacora.registrar(ctx, {
      modulo: 'sucursales',
      accion: 'actualizar',
      entidad: 'sucursal',
      entidad_id: ctx.sucursalId,
      descripcion: despues.nombre,
      datos_antes: { ...antes },
      datos_despues: { ...despues },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
    return despues;
  }

  private async leer(ctx: ContextoSolicitud): Promise<SucursalFila> {
    const fila = await this.sucursales.buscar(ctx.organizacionId, ctx.sucursalId);
    if (!fila) throw new NoEncontrado('La sucursal');
    return fila;
  }
}

function exigirPropietario(ctx: ContextoSolicitud): void {
  if (!ctx.esPropietario) {
    throw new ErrorNegocio('SOLO_PROPIETARIO', 'Solo el propietario puede cambiar la sucursal.', HttpStatus.FORBIDDEN);
  }
}

function aDetalle(s: SucursalFila): SucursalDetalle {
  const parametro = (clave: string, porDefecto: number) => {
    const valor = s.parametros.find((p) => p.clave === clave)?.valor;
    const numero = typeof valor === 'number' || typeof valor === 'string' ? Number(valor) : NaN;
    return Number.isFinite(numero) && numero >= 0 ? numero : porDefecto;
  };
  return {
    id: s.id,
    codigo: s.codigo,
    nombre: s.nombre,
    direccion: s.direccion,
    ciudad: s.ciudad,
    telefono: s.telefono,
    municipio: s.municipio,
    zonaHoraria: s.zona_horaria,
    imagenId: s.imagen_id,
    imagen: s.imagen?.ruta ?? null,
    imagenUrl: urlImagenProducto(s.imagen),
    corteJornada: s.hora_corte_jornada.toISOString().slice(11, 16),
    toleranciaArqueo: parametro(PARAMETRO_TOLERANCIA_ARQUEO, TOLERANCIA_ARQUEO_POR_DEFECTO),
    minutosCortesia: parametro(PARAMETRO_MINUTOS_CORTESIA, 0),
  };
}
