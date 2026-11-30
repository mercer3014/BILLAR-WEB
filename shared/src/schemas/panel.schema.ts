import { z } from 'zod';
import { idSchema } from './comunes.schema.js';
import type { Alerta } from './alertas.schema.js';

/** GET /panel. `sucursalId` ausente: la sucursal de la sesión. `todas` solo con alcance de dueño. */
export const consultaPanelSchema = z.strictObject({
  sucursalId: z.union([idSchema, z.literal('todas')]).optional(),
});

export type ConsultaPanel = z.infer<typeof consultaPanelSchema>;

export type DireccionVariacion = 'sube' | 'baja' | 'igual';

export interface ResumenAhoraPanel {
  mesasEnUso: number;
  mesasTotal: number;
  ocupacionPct: number;
  porCobrar: number;
}

export interface ResumenHoyPanel {
  ventasHoy: number;
  ventasAyerMismaHora: number;
  /** null si ayer a esta hora no hubo ventas y hoy sí: no hay base para el porcentaje. */
  variacionPct: number | null;
  direccion: DireccionVariacion;
  ticketPromedio: number;
  tiempo: number;
  consumo: number;
}

export interface TurnoAbiertoPanel {
  turnoId: string;
  sucursalId: string;
  sucursalNombre: string;
  caja: string;
  cajero: string;
  abiertoEn: string;
  /** null si quien mira no tiene `caja.ver_esperado` (el arqueo sigue ciego). */
  efectivoEsperado: number | null;
}

export interface UltimoCierrePanel {
  turnoId: string;
  sucursalId: string;
  sucursalNombre: string;
  caja: string;
  cajero: string;
  cerradoEn: string;
  /** Contado menos esperado. Positivo: sobrante. Negativo: faltante. */
  diferencia: number;
}

export interface FilaSucursalPanel {
  sucursalId: string;
  nombre: string;
  ventasHoy: number;
  ocupacionPct: number;
  alertas: number;
}

export interface PanelDueno {
  actualizadoEn: string;
  sucursalId: string | 'todas';
  sucursales: { id: string; nombre: string }[];
  ahora: ResumenAhoraPanel;
  hoy: ResumenHoyPanel;
  cajas: {
    abiertas: TurnoAbiertoPanel[];
    ultimoCierre: UltimoCierrePanel | null;
  };
  /** Ordenadas por gravedad y antigüedad. La pantalla muestra las tres primeras. */
  alertas: Alerta[];
  /** Solo cuando el alcance es todas las sucursales. */
  porSucursal: FilaSucursalPanel[] | null;
}

/** Cobro usado para comparar hoy con ayer a la misma hora. */
export interface PagoEnVentana {
  cuentaId: string;
  sucursalId: string;
  fecha: string;
  monto: number;
  estado: 'CONFIRMADO' | 'PENDIENTE';
}

export interface ItemEnVentana {
  cuentaId: string;
  sucursalId: string;
  tipo: 'TIEMPO' | 'PRODUCTO' | 'SERVICIO';
  subtotal: number;
}
