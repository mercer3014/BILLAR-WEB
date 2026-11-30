import { z } from 'zod';
import { idSchema } from './comunes.schema.js';

/** GET /alertas. Sin parámetros: la sucursal de la sesión. `todas=1` o `sucursalId` piden alcance de dueño. */
export const consultaAlertasSchema = z.strictObject({
  todas: z.literal('1').optional(),
  sucursalId: z.union([idSchema, z.literal('todas')]).optional(),
});

export type ConsultaAlertas = z.infer<typeof consultaAlertasSchema>;

export const TIPOS_ALERTA = [
  'tiempo_vencido',
  'mesa_sin_movimiento',
  'cuenta_sin_mesa',
  'reserva_no_llego',
  'pago_por_verificar',
  'caja_abierta',
  'stock_bajo',
] as const;

export type TipoAlerta = (typeof TIPOS_ALERTA)[number];
export type GravedadAlerta = 'aviso' | 'urgente';

export interface Alerta {
  /** Estable mientras dure la condición, para saber si apareció una urgente nueva. */
  id: string;
  tipo: TipoAlerta;
  gravedad: GravedadAlerta;
  titulo: string;
  detalle: string;
  /** Instante en que empezó la condición (ISO). */
  desde: string;
  monto: number | null;
  enlace: string;
  sucursalId: string;
  sucursalNombre: string;
}

export interface ListaAlertas {
  actualizadoEn: string;
  alertas: Alerta[];
}

/** Fotografía que arma el servicio a partir de salón, reservas, pagos, caja y stock. */
export interface HechoPartida {
  sucursalId: string;
  sucursalNombre: string;
  mesaId: string;
  mesaNombre: string;
  modalidad: 'LIBRE' | 'FIJO' | 'PREPAGO';
  minutosExcedidos: number;
  minutosJugados: number;
  consumo: number;
  cantidadPausas: number;
  /** Sigue corriendo: no está pausada. */
  enJuego: boolean;
  monto: number;
  iniciaEn: string;
}

export interface HechoCuentaSinMesa {
  sucursalId: string;
  sucursalNombre: string;
  cuentaId: string;
  numero: number;
  abiertaEn: string;
  saldo: number;
  /** true si nació de una división de cuenta. */
  esDivision: boolean;
}

export interface HechoReserva {
  sucursalId: string;
  sucursalNombre: string;
  reservaId: string;
  mesaNombre: string;
  contacto: string;
  iniciaEn: string;
  estado: 'PENDIENTE' | 'CONFIRMADA' | 'CUMPLIDA' | 'CANCELADA' | 'NO_ASISTIO';
}

export interface HechoPagoPendiente {
  sucursalId: string;
  sucursalNombre: string;
  pagoId: string;
  monto: number;
  metodo: string;
  fecha: string;
  cuentaNumero: number;
}

export interface HechoTurnoAbierto {
  sucursalId: string;
  sucursalNombre: string;
  turnoId: string;
  caja: string;
  cajero: string;
  abiertoEn: string;
}

export interface HechoStockBajo {
  sucursalId: string;
  sucursalNombre: string;
  cantidad: number;
}

export interface HechosAlertas {
  partidas: HechoPartida[];
  cuentasSinMesa: HechoCuentaSinMesa[];
  reservas: HechoReserva[];
  pagosPendientes: HechoPagoPendiente[];
  turnosAbiertos: HechoTurnoAbierto[];
  stockBajo: HechoStockBajo[];
}
