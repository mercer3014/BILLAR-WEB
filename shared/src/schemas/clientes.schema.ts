import { z } from 'zod';

/** Contratos de clientes (por ahora, lo que necesita el fiado al cobrar). */

export const buscarClientesSchema = z.object({
  buscar: z.string().trim().max(100).optional(),
});

export type BuscarClientes = z.infer<typeof buscarClientesSchema>;

export interface ClienteCredito {
  id: string;
  nombre: string;
  telefono: string | null;
  documento: string | null;
  limiteCredito: number;
  /** Lo que debe de cuentas fiadas */
  saldoPendiente: number;
  /** Lo que todavía se le puede fiar */
  disponible: number;
}
