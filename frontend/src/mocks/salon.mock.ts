import type {
  EntradaCalculoTiempo,
  ModalidadTiempo,
  TarifaAplicada,
} from '@taco/shared';
import type { EstadoMesa } from '@/components/ui/chip';
import type { NombreIcono } from '@/components/ui/icono';

export type TipoMesaFiltro = 'todas' | 'pool' | 'cartas' | 'salas' | 'consumo';

export type MesaEjemplo = {
  id: string;
  nombre: string;
  numero: string;
  colorBola: string;
  cue?: boolean;
  tipo: Exclude<TipoMesaFiltro, 'todas'>;
  zona: string;
  estado: EstadoMesa;
  descripcion: string;
  imagen: string;
  fotoRespaldo: string;
  /** Texto de monto en tarjetas compactas (salas / consumo). */
  montoEtiqueta?: string;
  /** Segundos jugados al cargar la pantalla (el reloj sigue desde ahí). */
  duracionInicialSegundos?: number;
  modalidad?: ModalidadTiempo;
  minutosContratados?: number;
  pausaActiva?: boolean;
  textoChip?: string;
  textoSecundario?: string;
  reservaHora?: string;
  reservaCliente?: string;
  enVivo?: boolean;
};

export const tarifaEjemploNoche: TarifaAplicada = {
  modalidad: 'POR_HORA',
  minutosBloque: 15,
  minutosTolerancia: 5,
  minutosMinimo: 30,
  redondeo: 0,
  franjas: [
    {
      nombre: 'Noche',
      diasSemana: [1, 2, 3, 4, 5, 6, 7],
      horaInicio: '18:00',
      horaFin: '02:00',
      precioHora: 20,
    },
  ],
  cruceFranja: 'PRORRATEO',
  zonaHoraria: 'America/La_Paz',
};

export const tarifaVip: TarifaAplicada = {
  ...tarifaEjemploNoche,
  franjas: [{ ...tarifaEjemploNoche.franjas[0]!, precioHora: 30 }],
};

export const zonasEjemplo = ['todas', 'Zona A', 'Zona B', 'Zona C'] as const;

export const mesasEjemplo: MesaEjemplo[] = [
  {
    id: '1',
    nombre: 'Pool 1',
    numero: '1',
    colorBola: '#f2b705',
    tipo: 'pool',
    zona: 'Zona A',
    estado: 'ocupada',
    descripcion: 'Pool 9 pies · Bs 20/h · Zona A',
    imagen: '/demo/mesas/pool-1.webp',
    fotoRespaldo: '#2a3a4a',
    duracionInicialSegundos: 1 * 3600 + 47 * 60 + 22,
    modalidad: 'LIBRE',
    enVivo: true,
  },
  {
    id: '2',
    nombre: 'Pool 2',
    numero: '2',
    colorBola: '#1f4fd8',
    tipo: 'pool',
    zona: 'Zona A',
    estado: 'libre',
    descripcion: 'Pool 9 pies · Bs 20/h · Zona A',
    imagen: '/demo/mesas/pool-2.webp',
    fotoRespaldo: '#3d4e3d',
  },
  {
    id: '3',
    nombre: 'Pool 3',
    numero: '3',
    colorBola: '#d7261e',
    tipo: 'pool',
    zona: 'Zona A',
    estado: 'excedida',
    descripcion: 'Pool 9 pies · Bs 20/h · Zona A',
    imagen: '/demo/mesas/pool-3.webp',
    fotoRespaldo: '#4a3535',
    duracionInicialSegundos: 1 * 3600 + 11 * 60 + 10,
    modalidad: 'FIJO',
    minutosContratados: 60,
    textoChip: '+11 MIN',
    textoSecundario: 'Fijo vencido · Bs 25',
    enVivo: true,
  },
  {
    id: '4',
    nombre: 'VIP',
    numero: '4',
    colorBola: '#5b2a9e',
    tipo: 'pool',
    zona: 'Zona B',
    estado: 'ocupada',
    descripcion: 'Pool 9 pies · Bs 30/h · Zona B',
    imagen: '/demo/mesas/vip.webp',
    fotoRespaldo: '#2e2a4a',
    duracionInicialSegundos: 38 * 60 + 40,
    modalidad: 'LIBRE',
    enVivo: true,
  },
  {
    id: '5',
    nombre: 'Pool 5',
    numero: '5',
    colorBola: '#f26b1d',
    tipo: 'pool',
    zona: 'Zona B',
    estado: 'pausada',
    descripcion: 'Pool 8 pies · Bs 20/h · Zona B',
    imagen: '/demo/mesas/pool-5.webp',
    fotoRespaldo: '#3a3a2e',
    duracionInicialSegundos: 42 * 60 + 5,
    modalidad: 'LIBRE',
    pausaActiva: true,
    textoSecundario: 'Pausa · 8 min',
  },
  {
    id: '6',
    nombre: 'Pool 6',
    numero: '6',
    colorBola: '#0f7a45',
    tipo: 'pool',
    zona: 'Zona B',
    estado: 'ocupada',
    descripcion: 'Pool 8 pies · Bs 20/h · Zona B',
    imagen: '/demo/mesas/pool-6.webp',
    fotoRespaldo: '#2a4a35',
    duracionInicialSegundos: 12 * 60 + 30,
    modalidad: 'LIBRE',
    textoSecundario: 'Mín. 30 min · Bs 10',
    enVivo: true,
  },
  {
    id: '7',
    nombre: 'Pool 7',
    numero: '7',
    colorBola: '#7a1e1e',
    tipo: 'pool',
    zona: 'Zona B',
    estado: 'reservada',
    descripcion: 'Pool 9 pies · Bs 20/h · Zona B',
    imagen: '/demo/mesas/pool-7.webp',
    fotoRespaldo: '#4a2a2a',
    reservaHora: '21:30',
    reservaCliente: 'Carla M.',
    textoSecundario: '4 pers. · 2 h',
  },
  {
    id: '8',
    nombre: 'Snooker',
    numero: '8',
    colorBola: '#0b0b0b',
    tipo: 'pool',
    zona: 'Zona C',
    estado: 'libre',
    descripcion: 'Snooker 12 pies · Bs 25/h · Zona C',
    imagen: '/demo/mesas/snooker.webp',
    fotoRespaldo: '#1a2a1a',
  },
  {
    id: 'c1',
    nombre: 'Cartas 1',
    numero: 'C1',
    colorBola: '#888888',
    cue: true,
    tipo: 'cartas',
    zona: 'Zona C',
    estado: 'ocupada',
    descripcion: 'Mesa de cartas · Bs 10/h · Zona C',
    imagen: '/demo/mesas/cartas-1.webp',
    fotoRespaldo: '#3a2e4a',
    duracionInicialSegundos: 2 * 3600 + 11 * 60,
    modalidad: 'LIBRE',
    enVivo: true,
  },
  {
    id: 'c2',
    nombre: 'Cartas 2',
    numero: 'C2',
    colorBola: '#888888',
    cue: true,
    tipo: 'cartas',
    zona: 'Zona C',
    estado: 'libre',
    descripcion: 'Mesa de cartas · Bs 10/h · Zona C',
    imagen: '/demo/mesas/cartas-2.webp',
    fotoRespaldo: '#2e3a4a',
  },
  {
    id: 's1',
    nombre: 'Sala privada',
    numero: 'S1',
    colorBola: '#4a3a5a',
    tipo: 'salas',
    zona: 'Zona B',
    estado: 'ocupada',
    descripcion: 'Sala privada · paquete 3 h',
    imagen: '/demo/mesas/sala-privada.webp',
    fotoRespaldo: '#3a2e4a',
    textoSecundario: 'Paquete 3 h · quedan 1:12',
    montoEtiqueta: 'Bs 186,00',
  },
  {
    id: 's2',
    nombre: 'Karaoke',
    numero: 'K1',
    colorBola: '#6a2a6a',
    tipo: 'salas',
    zona: 'Zona B',
    estado: 'reservada',
    descripcion: 'Karaoke · reserva nocturna',
    imagen: '/demo/mesas/karaoke.webp',
    fotoRespaldo: '#4a2a4a',
    reservaHora: '22:00',
    textoSecundario: '22:00 · cumpleaños · 12 pers.',
    montoEtiqueta: 'Seña Bs 50,00',
  },
  {
    id: 'x1',
    nombre: 'Consumo 1',
    numero: 'X1',
    colorBola: '#3a5a4a',
    tipo: 'consumo',
    zona: 'Zona A',
    estado: 'ocupada',
    descripcion: 'Mesa de consumo',
    imagen: '/demo/mesas/consumo-1.webp',
    fotoRespaldo: '#2e4a3a',
    textoSecundario: 'Solo consumo · 4 pers.',
    montoEtiqueta: 'Bs 54,00',
  },
  {
    id: 'x2',
    nombre: 'Consumo 2',
    numero: 'X2',
    colorBola: '#3a5a4a',
    tipo: 'consumo',
    zona: 'Zona A',
    estado: 'libre',
    descripcion: 'Mesa de consumo',
    imagen: '/demo/mesas/consumo-2.webp',
    fotoRespaldo: '#2e4a3a',
    textoSecundario: 'Solo consumo',
    montoEtiqueta: '—',
  },
];

export const iconoPorTipo: Record<Exclude<TipoMesaFiltro, 'todas'>, NombreIcono> = {
  pool: 'pool',
  cartas: 'cartas',
  salas: 'salas',
  consumo: 'consumo',
};

export const tiposGrilla: MesaEjemplo['tipo'][] = ['pool', 'cartas'];

export const tiposCompacta: MesaEjemplo['tipo'][] = ['salas', 'consumo'];

export function esMesaGrilla(mesa: MesaEjemplo): boolean {
  return tiposGrilla.includes(mesa.tipo);
}

export function esMesaCompacta(mesa: MesaEjemplo): boolean {
  return tiposCompacta.includes(mesa.tipo);
}

export function conteosPorTipo(mesas: MesaEjemplo[]) {
  const pool = mesas.filter((m) => m.tipo === 'pool').length;
  const cartas = mesas.filter((m) => m.tipo === 'cartas').length;
  const salas = mesas.filter((m) => m.tipo === 'salas').length;
  const consumo = mesas.filter((m) => m.tipo === 'consumo').length;
  return { todas: mesas.length, pool, cartas, salas, consumo };
}

export function conteosPorEstado(mesas: MesaEjemplo[]) {
  return {
    libre: mesas.filter((m) => m.estado === 'libre').length,
    ocupada: mesas.filter((m) => m.estado === 'ocupada').length,
    excedida: mesas.filter((m) => m.estado === 'excedida').length,
    pausada: mesas.filter((m) => m.estado === 'pausada').length,
    reservada: mesas.filter((m) => m.estado === 'reservada').length,
  };
}

export function entradaCalculoDesdeMesa(
  mesa: MesaEjemplo,
  ahora: Date,
  montajeMs: number,
): EntradaCalculoTiempo | null {
  if (!mesa.duracionInicialSegundos || !mesa.modalidad) return null;
  const fin = ahora;
  const segundosExtra = Math.max(0, (ahora.getTime() - montajeMs) / 1000);
  const duracionTotal = mesa.duracionInicialSegundos + segundosExtra;
  const inicio = new Date(fin.getTime() - duracionTotal * 1000);
  const pausas = mesa.pausaActiva
    ? [{ inicio: new Date(fin.getTime() - 8 * 60_000), fin: null }]
    : [];
  const tarifa = mesa.nombre === 'VIP' ? tarifaVip : tarifaEjemploNoche;
  return {
    inicio,
    fin,
    pausas,
    modalidad: mesa.modalidad,
    minutosContratados: mesa.minutosContratados ?? null,
    tarifa,
  };
}