import type { EntradaCalculoTiempo, MesaSalon, PartidaEnCurso } from '@taco/shared';
import type { EstadoMesa } from '@/components/ui/chip';
import type { NombreIcono } from '@/components/ui/icono';

export type TipoMesaFiltro = 'todas' | 'pool' | 'cartas' | 'salas' | 'consumo';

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
    case 'MANTENIMIENTO':
    default:
      return 'libre';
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

export function offsetServidorMs(ahoraServidorIso: string): number {
  return new Date(ahoraServidorIso).getTime() - Date.now();
}