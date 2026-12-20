import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_SALON,
  PARAMETRO_MINUTOS_CORTESIA,
  PARAMETRO_TOLERANCIA_ARQUEO,
  TOLERANCIA_ARQUEO_POR_DEFECTO,
  type ActualizarSucursal,
  type DatosSucursal,
  type GuardarMarcaNegocio,
  type ListadoSucursales,
  type MarcaNegocio,
  type SucursalDatos,
  type SucursalDetalle,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { SucursalesModel, type AltaSucursal, type MarcaFila, type SucursalFila } from '../models/sucursales.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { urlImagenProducto } from '../utils/url-archivo.js';
import { BitacoraService } from './bitacora.service.js';
import { ROL_DUENO } from './reglas-roles.js';

const CORTE_JORNADA_NUEVA = '06:00';
const ZONA_INICIAL = 'General';
const CAJA_MOSTRADOR_CODIGO = '099';
const CAJA_MOSTRADOR_NOMBRE = 'Caja de mostrador';
const CORRELATIVOS_NUEVA = ['CUENTA', 'TICKET', 'TURNO', 'COMPRA'] as const;

/**
 * CAPA SERVICE: datos y parámetros de la sucursal de la sesión, y logo del negocio. Solo el propietario
 * edita; el logo y el nombre comercial los lee cualquier usuario con sesión.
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

  /** Logo y nombre comercial: los muestran el lobby, el menú lateral y el ingreso. */
  async obtenerMarca(ctx: ContextoSolicitud): Promise<MarcaNegocio> {
    const fila = await this.sucursales.leerMarca(ctx.organizacionId);
    if (!fila) throw new NoEncontrado('El negocio');
    return aMarca(fila);
  }

  async guardarMarca(ctx: ContextoSolicitud, d: GuardarMarcaNegocio): Promise<MarcaNegocio> {
    exigirPropietario(ctx);
    const antes = await this.obtenerMarca(ctx);
    if (d.logoId && !(await this.sucursales.existeImagen(ctx.organizacionId, d.logoId))) {
      throw new ErrorNegocio('REFERENCIA_INVALIDA', 'La imagen del logo no existe.', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    await this.sucursales.guardarMarca(ctx.organizacionId, d.nombreComercial, d.logoId);
    const despues = await this.obtenerMarca(ctx);
    await this.bitacora.registrar(ctx, {
      modulo: 'sucursales',
      accion: 'actualizar',
      entidad: 'organizacion',
      entidad_id: ctx.organizacionId,
      descripcion: `Logo y nombre del negocio: ${despues.nombreComercial}`,
      datos_antes: { nombreComercial: antes.nombreComercial, logoId: antes.logoId },
      datos_despues: { nombreComercial: despues.nombreComercial, logoId: despues.logoId },
    });
    return despues;
  }

  async actualizar(ctx: ContextoSolicitud, d: ActualizarSucursal): Promise<SucursalDetalle> {
    exigirPropietario(ctx);
    const antes = aDetalle(await this.leer(ctx));

    if (d.codigo !== antes.codigo && (await this.sucursales.existeCodigo(ctx.organizacionId, d.codigo, ctx.sucursalId))) {
      throw new ErrorNegocio('CODIGO_DUPLICADO', `Ya existe una sucursal con el código ${d.codigo}.`, HttpStatus.CONFLICT);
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

  /** Tablero del propietario: todas las sucursales activas de su organización. */
  async listar(ctx: ContextoSolicitud): Promise<ListadoSucursales> {
    exigirPropietario(ctx);
    const sucursales = await this.sucursales.resumen(ctx.organizacionId);
    return {
      sucursales,
      totales: {
        ventasHoy: sumarMontos(sucursales.map((s) => s.ventasHoy)),
        mesasEnUso: sucursales.reduce((n, s) => n + s.mesasEnUso, 0),
        mesasTotal: sucursales.reduce((n, s) => n + s.mesasTotal, 0),
        porCobrar: sumarMontos(sucursales.map((s) => s.porCobrar)),
        cajasAbiertas: sucursales.filter((s) => s.cajaAbierta).length,
        sucursales: sucursales.length,
      },
    };
  }

  /**
   * Crea la sucursal y lo mínimo para operarla. Queda activa: el dueño la ve
   * en cambiar-sucursal porque ese listado toma las activas de la organización.
   */
  async crear(ctx: ContextoSolicitud, d: DatosSucursal): Promise<SucursalDatos> {
    exigirPropietario(ctx);
    const alta = planAlta(d);
    const resultado = await this.sucursales.crearCompleta(ctx.organizacionId, ctx.usuarioId, alta);
    if (!resultado.ok) throw errorAlta(resultado.motivo, d.codigo);

    const sucursal = resultado.sucursal;
    await this.bitacora.registrar(ctx, {
      sucursal_id: sucursal.id,
      modulo: 'sucursales',
      accion: 'crear',
      entidad: 'sucursal',
      entidad_id: sucursal.id,
      descripcion: sucursal.nombre,
      datos_despues: {
        ...aDatos(sucursal),
        corteJornada: alta.corteJornada,
        toleranciaArqueo: alta.toleranciaArqueo,
        zona: alta.zonaNombre,
        caja: alta.cajaCodigo,
        rol: alta.rolNombre,
      },
    });
    return aDatos(sucursal);
  }

  /** Edita código, nombre y contacto de una sucursal de la organización. */
  async actualizarDatos(ctx: ContextoSolicitud, sucursalId: string, d: DatosSucursal): Promise<SucursalDatos> {
    exigirPropietario(ctx);
    const resultado = await this.sucursales.actualizarDatos(ctx.organizacionId, sucursalId, d);
    if (!resultado.ok) {
      if (resultado.motivo === 'CODIGO_DUPLICADO') throw errorCodigoDuplicado(d.codigo);
      throw sucursalAjena();
    }
    await this.bitacora.registrar(ctx, {
      sucursal_id: sucursalId,
      modulo: 'sucursales',
      accion: 'actualizar',
      entidad: 'sucursal',
      entidad_id: sucursalId,
      descripcion: resultado.despues.nombre,
      datos_antes: { ...aDatos(resultado.antes) },
      datos_despues: { ...aDatos(resultado.despues) },
    });
    return aDatos(resultado.despues);
  }

  /** Desactiva. No borra ventas, mesas ni caja. */
  async desactivar(ctx: ContextoSolicitud, sucursalId: string): Promise<{ id: string }> {
    exigirPropietario(ctx);
    const resultado = await this.sucursales.desactivar(ctx.organizacionId, sucursalId);
    if (!resultado.ok) throw errorDesactivar(resultado.motivo);
    await this.bitacora.registrar(ctx, {
      sucursal_id: sucursalId,
      modulo: 'sucursales',
      accion: 'desactivar',
      entidad: 'sucursal',
      entidad_id: sucursalId,
      descripcion: resultado.antes.nombre,
      datos_antes: { estado: 'ACTIVO', ...aDatos(resultado.antes) },
      datos_despues: { estado: 'INACTIVO', ...aDatos(resultado.antes) },
    });
    return { id: sucursalId };
  }

  private async leer(ctx: ContextoSolicitud): Promise<SucursalFila> {
    const fila = await this.sucursales.buscar(ctx.organizacionId, ctx.sucursalId);
    if (!fila) throw new NoEncontrado('La sucursal');
    return fila;
  }
}

/** Plan de alta: caja, parámetros, ticket, correlativos, zona y rol Dueño. */
export function planAlta(d: DatosSucursal): AltaSucursal {
  return {
    ...d,
    toleranciaArqueo: TOLERANCIA_ARQUEO_POR_DEFECTO,
    corteJornada: CORTE_JORNADA_NUEVA,
    zonaHoraria: null,
    zonaNombre: ZONA_INICIAL,
    cajaCodigo: CAJA_MOSTRADOR_CODIGO,
    cajaNombre: CAJA_MOSTRADOR_NOMBRE,
    rolNombre: ROL_DUENO,
    correlativos: CORRELATIVOS_NUEVA,
    ticket: {
      anchoPapel: 'MM80',
      mostrarDocumento: true,
      abrirGaveta: true,
      imprimirAlCobrar: true,
    },
  };
}

function aDatos(s: SucursalDatos): SucursalDatos {
  return {
    id: s.id,
    codigo: s.codigo,
    nombre: s.nombre,
    direccion: s.direccion,
    ciudad: s.ciudad,
    telefono: s.telefono,
  };
}

function sumarMontos(valores: number[]): number {
  return valores.reduce((acum, n) => acum + Math.round(n * 100), 0) / 100;
}

function sucursalAjena(): ErrorNegocio {
  return new ErrorNegocio(
    'NO_ENCONTRADO',
    'La sucursal no existe o no pertenece a tu organización.',
    HttpStatus.NOT_FOUND,
  );
}

function errorCodigoDuplicado(codigo: string): ErrorNegocio {
  return new ErrorNegocio('CODIGO_DUPLICADO', `Ya existe una sucursal con el código ${codigo}.`, HttpStatus.CONFLICT);
}

function errorAlta(motivo: 'CODIGO_DUPLICADO' | 'SIN_ROL_DUENO', codigo: string): ErrorNegocio {
  if (motivo === 'CODIGO_DUPLICADO') return errorCodigoDuplicado(codigo);
  return new ErrorNegocio(
    'SIN_ROL_DUENO',
    'No está configurado el rol Dueño. No se creó la sucursal.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );
}

function errorDesactivar(motivo: 'NO_ENCONTRADA' | 'ULTIMA_ACTIVA' | 'TURNO_ABIERTO' | 'CUENTAS_ABIERTAS'): ErrorNegocio {
  if (motivo === 'NO_ENCONTRADA') return sucursalAjena();
  if (motivo === 'ULTIMA_ACTIVA') {
    return new ErrorNegocio('ULTIMA_SUCURSAL', 'No se puede desactivar la única sucursal activa.', HttpStatus.CONFLICT);
  }
  if (motivo === 'TURNO_ABIERTO') {
    return new ErrorNegocio('TURNO_ABIERTO', 'No se puede desactivar: hay un turno de caja abierto.', HttpStatus.CONFLICT);
  }
  return new ErrorNegocio('CUENTAS_ABIERTAS', 'No se puede desactivar: hay cuentas abiertas.', HttpStatus.CONFLICT);
}

function exigirPropietario(ctx: ContextoSolicitud): void {
  if (!ctx.esPropietario) {
    throw new ErrorNegocio('SOLO_PROPIETARIO', 'Solo el propietario puede administrar las sucursales.', HttpStatus.FORBIDDEN);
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
    corteJornada: s.hora_corte_jornada.toISOString().slice(11, 16),
    toleranciaArqueo: parametro(PARAMETRO_TOLERANCIA_ARQUEO, TOLERANCIA_ARQUEO_POR_DEFECTO),
    minutosCortesia: parametro(PARAMETRO_MINUTOS_CORTESIA, 0),
  };
}

function aMarca(f: MarcaFila): MarcaNegocio {
  return {
    nombreComercial: f.nombre_comercial,
    logoId: f.logo?.id ?? null,
    logoUrl: urlImagenProducto(f.logo),
  };
}
