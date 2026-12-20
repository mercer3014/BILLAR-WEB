import type { OpcionesImpresionTicket } from './ticket.schema.js';

/** Ticket de cobro (nota de venta). No es un documento fiscal. */

export type AnchoTicket = 58 | 80;

export interface LineaTicket {
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  descuento: number;
}

export interface PartidaTicket {
  modalidad: string;
  iniciaEn: string;
  terminaEn: string | null;
  minutosJugados: number;
  minutosCobrados: number;
}

export interface PagoTicket {
  metodo: string;
  monto: number;
  recibido: number | null;
  cambio: number;
  referencia: string | null;
  /** true: falta verificarlo contra el banco */
  pendiente: boolean;
}

/** Contenido congelado al cobrar: reimprimir muestra exactamente lo mismo. */
export interface ContenidoTicket {
  negocio: string;
  sucursal: string;
  direccion: string | null;
  telefono: string | null;
  nit: string | null;
  encabezado: string | null;
  pie: string | null;
  zonaHoraria: string;
  numeroTicket: number;
  numeroCuenta: number;
  mesa: string | null;
  /** Cliente de la cuenta. Los tickets guardados antes de este campo no lo traen. */
  cliente?: string | null;
  cajero: string;
  /** Instante del cobro (ISO); se muestra en la hora de la sucursal */
  fecha: string;
  partidas: PartidaTicket[];
  items: LineaTicket[];
  descuentos: { motivo: string; monto: number }[];
  subtotal: number;
  descuentoTotal: number;
  total: number;
  pagos: PagoTicket[];
  cambio: number;
  fiado: { cliente: string; monto: number; deudaTotal: number } | null;
}

export interface TicketCobro {
  comprobanteId: string;
  numero: number;
  vecesImpreso: number;
  /** Según la impresora configurada hoy en la sucursal */
  anchoPapel: AnchoTicket;
  /** Qué mostrar al imprimir, según la configuración vigente de la sucursal */
  opciones: OpcionesImpresionTicket;
  contenido: ContenidoTicket;
}

export interface TicketReciente {
  cuentaId: string;
  cuentaNumero: number;
  numero: number;
  mesa: string | null;
  total: number;
  emitidoEn: string;
  vecesImpreso: number;
}
