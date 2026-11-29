import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_SALON,
  type ActualizarTarifa,
  type CambiarEstadoTarifa,
  type CrearTarifa,
  type TarifaDetalle,
} from '@taco/shared';
import { ConflictoVersion, ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import {
  TarifasModel,
  type DatosFranjaFila,
  type DatosTarifaFila,
  type TarifaFila,
} from '../models/tarifas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';

/** CAPA SERVICE: tarifas por franja horaria. La forma y los solapes los valida el esquema Zod. */
@Injectable()
export class TarifasService {
  constructor(
    private readonly tarifas: TarifasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async listar(ctx: ContextoSolicitud): Promise<TarifaDetalle[]> {
    return (await this.tarifas.listar(ctx.sucursalId)).map(aDetalle);
  }

  async crear(ctx: ContextoSolicitud, d: CrearTarifa): Promise<TarifaDetalle> {
    await this.exigirNombreLibre(ctx, d.nombre);
    const id = await this.tarifas.crear(ctx.sucursalId, aDatos(d), d.franjas.map(aFranja));
    const creada = aDetalle(await this.leer(ctx, id));
    await this.registrar(ctx, 'crear', creada, undefined);
    return creada;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: ActualizarTarifa): Promise<TarifaDetalle> {
    const antes = aDetalle(await this.leer(ctx, id));
    if (d.nombre !== antes.nombre) await this.exigirNombreLibre(ctx, d.nombre, id);

    const guardada = await this.tarifas.actualizar(
      ctx.sucursalId,
      id,
      d.version,
      aDatos(d),
      d.franjas.map(aFranja),
    );
    if (!guardada) throw new ConflictoVersion();

    const despues = aDetalle(await this.leer(ctx, id));
    await this.registrar(ctx, 'actualizar', despues, antes);
    return despues;
  }

  async cambiarEstado(ctx: ContextoSolicitud, id: string, d: CambiarEstadoTarifa): Promise<TarifaDetalle> {
    const antes = aDetalle(await this.leer(ctx, id));
    // Sin tarifa activa la mesa no se puede abrir: primero hay que cambiarle la tarifa
    if (d.estado === 'INACTIVO' && antes.mesas > 0) {
      throw new ErrorNegocio(
        'TARIFA_EN_USO',
        `Hay ${antes.mesas} ${antes.mesas === 1 ? 'mesa que usa' : 'mesas que usan'} esta tarifa. Asígnales otra antes de desactivarla.`,
        HttpStatus.CONFLICT,
      );
    }
    if (!(await this.tarifas.cambiarEstado(ctx.sucursalId, id, d.version, d.estado))) throw new ConflictoVersion();

    const despues = aDetalle(await this.leer(ctx, id));
    await this.registrar(ctx, d.estado === 'ACTIVO' ? 'activar' : 'desactivar', despues, antes);
    return despues;
  }

  private async leer(ctx: ContextoSolicitud, id: string): Promise<TarifaFila> {
    const tarifa = await this.tarifas.buscar(ctx.sucursalId, id);
    if (!tarifa) throw new NoEncontrado('La tarifa');
    return tarifa;
  }

  private async exigirNombreLibre(ctx: ContextoSolicitud, nombre: string, excluirId?: string): Promise<void> {
    const buscado = nombre.toLocaleLowerCase('es');
    const todas = await this.tarifas.listar(ctx.sucursalId);
    if (todas.some((t) => t.id !== excluirId && t.nombre.toLocaleLowerCase('es') === buscado)) {
      throw new ErrorNegocio('NOMBRE_DUPLICADO', `Ya existe una tarifa llamada ${nombre}.`, HttpStatus.CONFLICT);
    }
  }

  private async registrar(
    ctx: ContextoSolicitud,
    accion: string,
    despues: TarifaDetalle,
    antes: TarifaDetalle | undefined,
  ): Promise<void> {
    await this.bitacora.registrar(ctx, {
      modulo: 'tarifas',
      accion,
      entidad: 'tarifa',
      entidad_id: despues.id,
      descripcion: `Tarifa ${despues.nombre}`,
      datos_antes: antes ? (antes as never) : null,
      datos_despues: despues as never,
    });
    // El salón muestra el precio vigente de las mesas libres
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioGeneral, {});
  }
}

const aHora = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00.000Z`);
const hhmm = (hora: Date) => hora.toISOString().slice(11, 16);

function aDatos(d: CrearTarifa): DatosTarifaFila {
  const paquete = d.modalidad === 'PAQUETE';
  return {
    nombre: d.nombre,
    modalidad: d.modalidad,
    minutos_bloque: d.minutosBloque,
    minutos_tolerancia: d.minutosTolerancia,
    minutos_minimo: d.minutosMinimo,
    redondeo: d.redondeo,
    precio_paquete: paquete ? d.precioPaquete : null,
    minutos_paquete: paquete ? d.minutosPaquete : null,
  };
}

function aFranja(f: CrearTarifa['franjas'][number]): DatosFranjaFila {
  return {
    nombre: f.nombre,
    dias_semana: [...f.diasSemana].sort((a, b) => a - b),
    hora_inicio: aHora(f.horaInicio),
    hora_fin: aHora(f.horaFin),
    precio_hora: f.precioHora,
  };
}

function aDetalle(t: TarifaFila): TarifaDetalle {
  return {
    id: t.id,
    nombre: t.nombre,
    modalidad: t.modalidad,
    minutosBloque: t.minutos_bloque,
    minutosTolerancia: t.minutos_tolerancia,
    minutosMinimo: t.minutos_minimo,
    redondeo: Number(t.redondeo),
    precioPaquete: t.precio_paquete == null ? null : Number(t.precio_paquete),
    minutosPaquete: t.minutos_paquete,
    estado: t.estado,
    version: t.version,
    mesas: t._count.mesas,
    franjas: t.franjas.map((f) => ({
      nombre: f.nombre,
      diasSemana: f.dias_semana,
      horaInicio: hhmm(f.hora_inicio),
      horaFin: hhmm(f.hora_fin),
      precioHora: Number(f.precio_hora),
    })),
  };
}
