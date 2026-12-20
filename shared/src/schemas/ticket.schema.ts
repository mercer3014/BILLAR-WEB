import { z } from 'zod';
import { textoLibreSchema } from './campos.schema.js';
import { textoOpcionalSchema } from './sucursal.schema.js';

/** `configuracion_ticket` de la sucursal de la sesión. */
export const guardarTicketSchema = z.strictObject({
  anchoPapel: z.enum(['MM58', 'MM80']),
  /** Texto libre: los nombres comerciales llevan &, apóstrofos, etc. */
  nombreNegocio: textoLibreSchema.pipe(z.string().min(1, 'Escribe el nombre del negocio').max(120)),
  encabezado: textoOpcionalSchema(300),
  pie: textoOpcionalSchema(300),
  mostrarDocumento: z.boolean(),
  abrirGaveta: z.boolean(),
  imprimirAlCobrar: z.boolean(),
  nombreImpresora: textoOpcionalSchema(120),
  /** Qué sale en lo impreso. La fecha y el número del ticket se imprimen siempre. */
  mostrarCliente: z.boolean(),
  mostrarMesa: z.boolean(),
  mostrarCajero: z.boolean(),
  mostrarTiempo: z.boolean(),
  mostrarLogo: z.boolean(),
});

export type ConfiguracionTicketDetalle = z.infer<typeof guardarTicketSchema>;

/** Lo que devuelve `GET /ticket`: la configuración y el logo vigente (solo lectura). */
export interface ConfiguracionTicketVista extends ConfiguracionTicketDetalle {
  /** Logo que se imprime: el del ticket o, si no hay, el del negocio. Null si no hay ninguno. */
  logoUrl: string | null;
}

/** Opciones de impresión que acompañan a cada ticket al imprimirlo (las vigentes en la sucursal). */
export interface OpcionesImpresionTicket {
  mostrarCliente: boolean;
  mostrarMesa: boolean;
  mostrarCajero: boolean;
  mostrarTiempo: boolean;
  /** Null si no hay logo o si se eligió no imprimirlo */
  logoUrl: string | null;
}

/** Valores de impresión cuando la sucursal todavía no guardó su configuración. */
export const OPCIONES_IMPRESION_POR_DEFECTO: Omit<OpcionesImpresionTicket, 'logoUrl'> = {
  mostrarCliente: true,
  mostrarMesa: true,
  mostrarCajero: true,
  mostrarTiempo: true,
};
