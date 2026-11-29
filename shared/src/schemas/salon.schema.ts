import type { ModalidadTiempo, TarifaAplicada } from '../rules/tarifa.rule.js';

/**
 * Contrato de GET /api/v1/salon (estado en vivo del salón de la sucursal de la sesión).
 * El navegador calcula el cronómetro y el monto con calcularCobroTiempo() a partir de
 * `inicia_en`, `pausas` y `tarifaAplicada`; el servidor no envía un contador que corre.
 */
export type EstadoSalonMesa = 'LIBRE' | 'OCUPADA' | 'EXCEDIDA' | 'PAUSADA' | 'RESERVADA' | 'INACTIVA' | 'MANTENIMIENTO';

export interface PartidaEnCurso {
  sesionId: string;
  cuentaId: string;
  iniciaEn: string; // ISO
  modalidad: ModalidadTiempo;
  minutosContratados: number | null;
  jugadores: number | null;
  pausas: { inicio: string; fin: string | null }[];
  tarifaAplicada: TarifaAplicada;
  /** Total de consumo (productos) ya cargado a la cuenta, en Bs */
  consumo: number;
  /** Descuentos dados a la cuenta, en Bs (solo si hay) */
  descuento?: number;
  cliente: string | null;
}

export interface MesaSalon {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  tipo: { codigo: string; nombre: string; cobraTiempo: boolean };
  zona: { id: string; nombre: string } | null;
  colorInsignia: string;
  imagen: string | null; // ruta pública, ej. /demo/mesas/pool-1.webp
  orden: number;
  version: number;
  /** Precio por hora vigente ahora (para mesas libres: "Bs 20/h") */
  precioHoraActual: number | null;
  estado: EstadoSalonMesa;
  partida: PartidaEnCurso | null;
  /** Cuenta abierta en la mesa (también en mesas de solo consumo, que no tienen partida) */
  cuentaAbierta: { cuentaId: string; abiertaEn: string; consumo: number; descuento?: number } | null;
  /** Próxima reserva de hoy (pendiente o confirmada) */
  reserva: { id: string; iniciaEn: string; terminaEn: string; contacto: string; personas: number | null } | null;
}

export interface ResumenSalon {
  sucursal: { id: string; nombre: string };
  ahoraServidor: string; // ISO: el navegador corrige la diferencia con su reloj
  turno: { id: string; numero: number; abiertoEn: string; caja: string } | null;
  mesas: MesaSalon[];
  metricas: { porCobrar: number; mesasEnUso: number; mesasActivas: number };
}

/** Eventos de Socket.IO (namespace /tiempo-real, sala de la sucursal) */
export const EVENTOS_SALON = {
  cambioMesa: 'salon:mesa', // payload: { mesaId: string } → volver a pedir /salon
  cambioGeneral: 'salon:refrescar', // payload: {}
} as const;
