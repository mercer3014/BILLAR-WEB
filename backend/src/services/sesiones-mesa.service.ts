import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_RESERVAS,
  EVENTOS_SALON,
  MAX_MINUTOS_CONTRATADOS,
  type AbrirMesa,
  type ExtenderTiempo,
  type ResultadoAbrirMesa,
  type ResultadoSesionMesa,
  type ResultadoTraspaso,
  type TarifaAplicada,
  type TraspasarSesion,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import type { Prisma } from '../generated/prisma/client.js';
import { CuentasModel, type MesaParaAbrirFila } from '../models/cuentas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import {
  errorMesaOcupada,
  esDuplicado,
  exigirCuentaAbierta,
  exigirMesaActiva,
  exigirMesaLibre,
  exigirTurnoAbierto,
  resolverReservaParaAbrir,
} from './cuentas.service.js';

/** CAPA SERVICE: partidas por tiempo (abrir, traspasar, pausar y reanudar). */
@Injectable()
export class SesionesMesaService {
  constructor(
    private readonly cuentas: CuentasModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async abrir(
    ctx: ContextoSolicitud,
    mesaId: string,
    d: AbrirMesa,
    ahora: Date = new Date(),
  ): Promise<ResultadoAbrirMesa> {
    let abierta: ResultadoAbrirMesa & { nombre: string };
    try {
      abierta = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
        const mesa = await op.bloquearMesa(mesaId);
        if (!mesa) throw new NoEncontrado('La mesa');
        exigirMesaActiva(mesa);
        await exigirMesaLibre(op, mesa);
        if (!mesa.tipo_mesa.cobra_tiempo) {
          throw new ErrorNegocio('MESA_SIN_TIEMPO', 'Esta mesa no cobra tiempo: abre una cuenta de consumo.');
        }
        const tarifa = fotoTarifa(mesa);
        const turno = await exigirTurnoAbierto(op, ctx.usuarioId);
        const reserva = await resolverReservaParaAbrir(op, mesa.id, d.reservaId, ahora);

        const cuenta = await op.crearCuenta({
          turno_id: turno.id,
          jornada_id: turno.jornada_id,
          numero: await op.siguienteNumeroCuenta(),
          origen: 'MESA',
          mesa_id: mesa.id,
          cliente_id: reserva?.cliente_id ?? null,
          reserva_id: reserva?.id ?? null,
          abierta_por_id: ctx.usuarioId,
          abierta_en: ahora,
        });
        const sesion = await op.crearSesion({
          cuenta_id: cuenta.id,
          mesa_id: mesa.id,
          tarifa_id: tarifa.id,
          modalidad: d.modalidad,
          minutos_contratados: d.modalidad === 'FIJO' ? d.minutosContratados : null,
          jugadores: d.jugadores ?? reserva?.personas ?? null,
          inicia_en: ahora,
          tarifa_aplicada: tarifa.aplicada as unknown as Prisma.InputJsonValue,
          estado: 'EN_JUEGO',
        });
        if (reserva) {
          await op.marcarReservaCumplida(reserva.id);
        }
        return {
          cuentaId: cuenta.id,
          sesionId: sesion.id,
          mesaId: mesa.id,
          numero: cuenta.numero,
          reservaId: reserva?.id ?? null,
          nombre: mesa.nombre,
        };
      });
    } catch (error) {
      if (esDuplicado(error)) throw errorMesaOcupada();
      throw error;
    }

    const { nombre, ...resultado } = abierta;
    await this.bitacora.registrar(ctx, {
      modulo: 'salon', accion: 'abrir_mesa', entidad: 'sesion_mesa', entidad_id: resultado.sesionId,
      descripcion: `${nombre} · cuenta N.º ${resultado.numero}`,
      datos_despues: {
        ...resultado,
        modalidad: d.modalidad,
        minutosContratados: d.modalidad === 'FIJO' ? (d.minutosContratados ?? null) : null,
        jugadores: d.jugadores ?? null,
      },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: resultado.mesaId });
    if (resultado.reservaId) {
      this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_RESERVAS.cambio, { reservaId: resultado.reservaId });
    }
    return resultado;
  }

  /**
   * Mueve la partida a otra mesa libre. El tiempo no se corta y se sigue cobrando con la tarifa
   * que se copió al abrir; la cuenta se va con la partida.
   */
  async traspasar(
    ctx: ContextoSolicitud,
    sesionId: string,
    d: TraspasarSesion,
    ahora: Date = new Date(),
  ): Promise<ResultadoTraspaso> {
    let hecho: ResultadoTraspaso & { origen: string; destino: string };
    try {
      hecho = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
        const antes = await op.buscarSesion(sesionId);
        if (!antes) throw new NoEncontrado('La partida');
        if (antes.mesa_id === d.mesaDestinoId) {
          throw new ErrorNegocio('MISMA_MESA', 'La partida ya está en esa mesa.', HttpStatus.BAD_REQUEST);
        }
        // Siempre en el mismo orden: dos traspasos cruzados no se bloquean entre sí
        const mesas = new Map<string, MesaParaAbrirFila | null>();
        for (const id of [antes.mesa_id, d.mesaDestinoId].sort()) mesas.set(id, await op.bloquearMesa(id));
        const destino = mesas.get(d.mesaDestinoId);
        if (!destino) throw new NoEncontrado('La mesa');

        const cuenta = exigirCuentaAbierta(await op.bloquearCuenta(antes.cuenta_id));
        const sesion = await op.buscarSesion(sesionId);
        if (!sesion || sesion.mesa_id !== antes.mesa_id || (sesion.estado !== 'EN_JUEGO' && sesion.estado !== 'PAUSADA')) {
          throw new ErrorNegocio('ESTADO_PARTIDA', 'La partida cambió. Revisa el salón.', HttpStatus.CONFLICT);
        }
        exigirMesaActiva(destino);
        if (!destino.tipo_mesa.cobra_tiempo) {
          throw new ErrorNegocio('MESA_SIN_TIEMPO', 'Esa mesa no cobra tiempo.', HttpStatus.CONFLICT);
        }
        await exigirMesaLibre(op, destino);

        await op.actualizarSesion(sesionId, { mesa_id: destino.id });
        await op.actualizarCuenta(cuenta.id, { mesa_id: destino.id });
        await op.crearTraspaso({
          sesion_id: sesionId,
          mesa_origen_id: sesion.mesa_id,
          mesa_destino_id: destino.id,
          usuario_id: ctx.usuarioId,
          motivo: d.motivo || null,
          fecha: ahora,
        });
        return {
          sesionId,
          cuentaId: cuenta.id,
          mesaOrigenId: sesion.mesa_id,
          mesaId: destino.id,
          origen: mesas.get(sesion.mesa_id)?.nombre ?? cuenta.mesa?.nombre ?? 'Mesa',
          destino: destino.nombre,
        };
      });
    } catch (error) {
      if (esDuplicado(error)) throw errorMesaOcupada();
      throw error;
    }

    const { origen, destino, ...resultado } = hecho;
    await this.bitacora.registrar(ctx, {
      modulo: 'salon', accion: 'traspasar', entidad: 'sesion_mesa', entidad_id: sesionId,
      descripcion: `${origen} → ${destino}${d.motivo ? ` · ${d.motivo}` : ''}`,
      datos_antes: { mesaId: resultado.mesaOrigenId },
      datos_despues: { mesaId: resultado.mesaId, motivo: d.motivo || null },
    });
    for (const mesaId of [resultado.mesaOrigenId, resultado.mesaId]) {
      this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId });
    }
    return resultado;
  }

  pausar(ctx: ContextoSolicitud, sesionId: string, ahora: Date = new Date()): Promise<ResultadoSesionMesa> {
    return this.cambiarEstado(ctx, sesionId, 'PAUSADA', ahora);
  }

  reanudar(ctx: ContextoSolicitud, sesionId: string, ahora: Date = new Date()): Promise<ResultadoSesionMesa> {
    return this.cambiarEstado(ctx, sesionId, 'EN_JUEGO', ahora);
  }

  /** Suma minutos al paquete contratado (solo modalidad FIJO). */
  async extenderTiempo(
    ctx: ContextoSolicitud,
    sesionId: string,
    d: ExtenderTiempo,
    ahora: Date = new Date(),
  ): Promise<ResultadoSesionMesa> {
    const resultado = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
      const sesion = await op.buscarSesion(sesionId);
      if (!sesion) throw new NoEncontrado('La partida');
      if (sesion.modalidad !== 'FIJO' || sesion.minutos_contratados == null) {
        throw new ErrorNegocio(
          'MODALIDAD_TIEMPO',
          'Solo se puede extender el tiempo en partidas con minutos contratados.',
          HttpStatus.CONFLICT,
        );
      }
      if (sesion.estado !== 'EN_JUEGO' && sesion.estado !== 'PAUSADA') {
        throw new ErrorNegocio('ESTADO_PARTIDA', 'La partida ya terminó.', HttpStatus.CONFLICT);
      }
      const actual = sesion.minutos_contratados;
      const nuevos = actual + d.minutos;
      if (nuevos > MAX_MINUTOS_CONTRATADOS) {
        throw new ErrorNegocio(
          'TIEMPO_MAXIMO',
          `El contrato no puede pasar de ${MAX_MINUTOS_CONTRATADOS} min.`,
          HttpStatus.CONFLICT,
        );
      }
      await op.actualizarSesion(sesionId, { minutos_contratados: nuevos });
      return {
        sesionId,
        mesaId: sesion.mesa_id,
        estado: sesion.estado,
        minutosContratados: nuevos,
        minutosAntes: actual,
      };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'salon',
      accion: 'extender_tiempo',
      entidad: 'sesion_mesa',
      entidad_id: sesionId,
      descripcion: `+${d.minutos} min`,
      datos_antes: { minutosContratados: resultado.minutosAntes },
      datos_despues: { minutosContratados: resultado.minutosContratados, fecha: ahora.toISOString() },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: resultado.mesaId });
    const { minutosAntes: _antes, ...respuesta } = resultado;
    return respuesta;
  }

  /** El tiempo entre pausar y reanudar queda en `pausa_sesion` y no se cobra. */
  private async cambiarEstado(
    ctx: ContextoSolicitud,
    sesionId: string,
    hacia: 'PAUSADA' | 'EN_JUEGO',
    ahora: Date,
  ): Promise<ResultadoSesionMesa> {
    const pausa = hacia === 'PAUSADA';
    const resultado = await this.cuentas.transaccion(ctx.sucursalId, async (op) => {
      const sesion = await op.buscarSesion(sesionId);
      if (!sesion) throw new NoEncontrado('La partida');

      if (!(await op.cambiarEstadoSesion(sesionId, pausa ? 'EN_JUEGO' : 'PAUSADA', hacia))) {
        const actual = await op.buscarSesion(sesionId);
        const mensaje =
          actual?.estado === hacia
            ? `La partida ya está ${pausa ? 'en pausa' : 'en juego'}.`
            : 'La partida ya terminó.';
        throw new ErrorNegocio('ESTADO_PARTIDA', mensaje, HttpStatus.CONFLICT);
      }

      if (pausa) await op.crearPausa(sesionId, ctx.usuarioId, ahora);
      else await op.cerrarPausas(sesionId, ahora);
      return { sesionId, mesaId: sesion.mesa_id, estado: hacia };
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'salon', accion: pausa ? 'pausar' : 'reanudar', entidad: 'sesion_mesa', entidad_id: sesionId,
      datos_despues: { ...resultado, fecha: ahora.toISOString() },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_SALON.cambioMesa, { mesaId: resultado.mesaId });
    return resultado;
  }
}

/** Copia de la tarifa vigente: cambiarla después no altera las partidas en curso. */
function fotoTarifa(mesa: MesaParaAbrirFila): { id: string; aplicada: TarifaAplicada } {
  const t = mesa.tarifa;
  if (!t || t.estado !== 'ACTIVO') {
    throw new ErrorNegocio('MESA_SIN_TARIFA', 'La mesa no tiene una tarifa activa. Asígnale una antes de abrirla.');
  }
  if (t.modalidad !== 'SIN_TIEMPO' && t.franjas.length === 0) {
    throw new ErrorNegocio('TARIFA_SIN_PRECIOS', 'La tarifa de esta mesa no tiene precios configurados.');
  }
  const hhmm = (hora: Date) => hora.toISOString().slice(11, 16);

  return {
    id: t.id,
    aplicada: {
      modalidad: t.modalidad,
      minutosBloque: t.minutos_bloque,
      minutosTolerancia: t.minutos_tolerancia,
      minutosMinimo: t.minutos_minimo,
      redondeo: Number(t.redondeo),
      precioPaquete: t.precio_paquete == null ? null : Number(t.precio_paquete),
      minutosPaquete: t.minutos_paquete,
      cruceFranja: 'PRORRATEO',
      zonaHoraria: mesa.sucursal.zona_horaria,
      franjas: t.franjas.map((f) => ({
        nombre: f.nombre,
        diasSemana: f.dias_semana,
        horaInicio: hhmm(f.hora_inicio),
        horaFin: hhmm(f.hora_fin),
        precioHora: Number(f.precio_hora),
      })),
    },
  };
}
