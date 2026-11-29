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
});

export type ConfiguracionTicketDetalle = z.infer<typeof guardarTicketSchema>;
