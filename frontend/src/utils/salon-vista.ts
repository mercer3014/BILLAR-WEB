import { calcularCobroTiempo } from '@taco/shared';
import type { EntradaCalculoTiempo, MesaSalon, PartidaEnCurso, ResultadoCalculoTiempo } from '@taco/shared';
import type { EstadoMesa } from '@/components/ui/chip';
import type { NombreIcono } from '@/components/ui/icono';

export type TipoMesaFiltro = 'todas' | 'pool' | 'cartas' | 'salas' | 'consumo';

const cobroPorPartida = new WeakMap<PartidaEnCurso, { ms: number; resultado: ResultadoCalculoTiempo }>();

/**
 * Cobro por tiempo de una partida, recordado por (partida, minuto cobrable). Los cronómetros se repintan
 * cada segundo pero el monto solo cambia con el minuto: así el cálculo corre una vez por minuto, no 60.
 */
export function cobroDePartida(partida: PartidaEnCurso, ahora: Date): ResultadoCalculoTiempo {
  const ms = ahora.getTime();
  const previo = cobroPorPartida.get(partida);
  if (previo && previo.ms === ms) return previo.resultado;
  const resultado = calcularCobroTiempo(entradaCalculoDesdePartida(partida, ahora));
  cobroPorPartida.set(partida, { ms, resultado });
  return resultado;
}

const TIPOS_GRILLA = new Set(['pool', 'cartas']);
const TIPOS_COMPACTA = new Set(['salas', 'consumo']);

export function estadoMesaUi(estado: MesaSalon['estado']): EstadoMesa {
  switch (estado) {
    case 'LIBRE':
      return 'libre';
    case 'OCUPADA':
      return 'ocupada';
    case 'EXCEDIDA':
      return 'excedida';
    case 'PAUSADA':
      return 'pausada';
    case 'RESERVADA':
      return 'reservada';
    case 'INACTIVA':
      return 'inactiva';
    case 'MANTENIMIENTO':
      return 'mantenimiento';
  }
}

export function tipoFiltroDesdeMesa(mesa: MesaSalon): Exclude<TipoMesaFiltro, 'todas'> {
  const codigo = mesa.tipo.codigo.toUpperCase();
  if (codigo === 'CARTAS') return 'cartas';
  if (codigo === 'CONSUMO') return 'consumo';
  if (codigo === 'SALA' || codigo === 'KARAOKE') return 'salas';
  return 'pool';
}

export function iconoPorTipoFiltro(tipo: Exclude<TipoMesaFiltro, 'todas'>): NombreIcono {
  const mapa: Record<Exclude<TipoMesaFiltro, 'todas'>, NombreIcono> = {
    pool: 'pool',
    cartas: 'cartas',
    salas: 'salas',
    consumo: 'consumo',
  };
  return mapa[tipo];
}

export function esMesaGrillaApi(mesa: MesaSalon): boolean {
  return TIPOS_GRILLA.has(tipoFiltroDesdeMesa(mesa));
}

export function esMesaCompactaApi(mesa: MesaSalon): boolean {
  return TIPOS_COMPACTA.has(tipoFiltroDesdeMesa(mesa));
}

export function entradaCalculoDesdePartida(partida: PartidaEnCurso, ahora: Date): EntradaCalculoTiempo {
  return {
    inicio: new Date(partida.iniciaEn),
    fin: ahora,
    pausas: partida.pausas.map((p) => ({
      inicio: new Date(p.inicio),
      fin: p.fin ? new Date(p.fin) : null,
    })),
    modalidad: partida.modalidad,
    minutosContratados: partida.minutosContratados,
    tarifa: partida.tarifaAplicada,
  };
}

export function descripcionMesa(mesa: MesaSalon): string {
  const partes = [mesa.tipo.nombre, mesa.zona?.nombre].filter(Boolean);
  if (!mesa.tipo.cobraTiempo) partes.unshift('Solo consumo');
  return partes.join(' · ') || mesa.nombre;
}

export function imagenMesa(mesa: MesaSalon): string {
  return mesa.imagen ?? '/demo/mesas/pool-1.webp';
}

export function numeroInsignia(mesa: MesaSalon): string {
  return mesa.codigo;
}

export function conteosPorTipoApi(mesas: MesaSalon[]) {
  const pool = mesas.filter((m) => tipoFiltroDesdeMesa(m) === 'pool').length;
  const cartas = mesas.filter((m) => tipoFiltroDesdeMesa(m) === 'cartas').length;
  const salas = mesas.filter((m) => tipoFiltroDesdeMesa(m) === 'salas').length;
  const consumo = mesas.filter((m) => tipoFiltroDesdeMesa(m) === 'consumo').length;
  return { todas: mesas.length, pool, cartas, salas, consumo };
}

export function conteosPorEstadoApi(mesas: MesaSalon[]) {
  return {
    libre: mesas.filter((m) => m.estado === 'LIBRE').length,
    ocupada: mesas.filter((m) => m.estado === 'OCUPADA').length,
    excedida: mesas.filter((m) => m.estado === 'EXCEDIDA').length,
    pausada: mesas.filter((m) => m.estado === 'PAUSADA').length,
    reservada: mesas.filter((m) => m.estado === 'RESERVADA').length,
  };
}

export function zonasDesdeMesas(mesas: MesaSalon[]): string[] {
  const nombres = new Set<string>();
  for (const m of mesas) {
    if (m.zona?.nombre) nombres.add(m.zona.nombre);
  }
  return [...nombres].sort((a, b) => a.localeCompare(b, 'es'));
}

/** Diferencia entre el reloj del servidor y el del equipo, medida cuando llegó la respuesta. */
export function offsetServidorMs(ahoraServidorIso: string, recibidoEnMs: number): number {
  return new Date(ahoraServidorIso).getTime() - recibidoEnMs;
}

/**
 * Instante para calcular el cobro que se mantiene igual dentro de un mismo minuto cobrable:
 * jugando, el comienzo del minuto jugado en curso; en pausa (el tiempo no avanza), el minuto de reloj.
 */
/** Milisegundos jugados sin pausas; se congela si hay una pausa abierta. */
export function milisegundosJugados(partida: PartidaEnCurso, ahoraMs: number): number {
  const inicio = Date.parse(partida.iniciaEn);
  const pausaAbierta = partida.pausas.find((p) => !p.fin);
  const finEfectivo = pausaAbierta ? Math.min(ahoraMs, Date.parse(pausaAbierta.inicio)) : ahoraMs;
  const pausadoMs = partida.pausas.reduce(
    (suma, p) => suma + (p.fin ? Date.parse(p.fin) - Date.parse(p.inicio) : 0),
    0,
  );
  return Math.max(0, finEfectivo - inicio - pausadoMs);
}

export function segundosJugados(partida: PartidaEnCurso, ahoraMs: number): number {
  return Math.floor(milisegundosJugados(partida, ahoraMs) / 1000);
}

export function instanteDeCalculo(partida: PartidaEnCurso, ahoraMs: number): number {
  const pausaAbierta = partida.pausas.find((p) => !p.fin);
  if (pausaAbierta) {
    return Math.max(Date.parse(pausaAbierta.inicio), ahoraMs - (ahoraMs % 60_000));
  }
  const pausadoMs = partida.pausas.reduce(
    (suma, p) => suma + (p.fin ? Date.parse(p.fin) - Date.parse(p.inicio) : 0),
    0,
  );
  // Sin recortar a cero: así el resultado es estable aunque el inicio quede por delante del reloj.
  // (useSyncExternalStore entra en bucle si el valor cambia en cada lectura.)
  const jugadoMs = ahoraMs - Date.parse(partida.iniciaEn) - pausadoMs;
  return ahoraMs - (jugadoMs % 60_000);
}