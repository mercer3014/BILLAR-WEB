import { repartirPagos, repartirPagosParciales, type ErrorReparto, type MetodoPagoDisponible } from '@taco/shared';

/** Un renglón de pago tal como se está escribiendo en el diálogo de cobro. */
export interface PagoEditado {
  id: number;
  /** null: el método por defecto (efectivo) */
  metodoId: string | null;
  /** En efectivo, lo que entrega el cliente */
  monto: number | null;
  referencia: string;
}

export const pagoVacio = (id: number): PagoEditado => ({ id, metodoId: null, monto: null, referencia: '' });

export interface FilaPago {
  pago: PagoEditado;
  metodo: MetodoPagoDisponible | null;
  efectivo: boolean;
  /** Un solo pago sin efectivo cubre el total: no se escribe el monto */
  implicito: boolean;
  importe: number | null;
}

export interface CalculoPagos {
  filas: FilaPago[];
  /** Lo que falta cubrir (al fiar: lo que se fía) */
  falta: number;
  cambio: number;
  /** Los pagos se pueden enviar */
  valido: boolean;
  problema: string | null;
  /** Monto que completa el total en el renglón indicado */
  loQueFalta: (id: number) => number | null;
}

const centavos = (bs: number | null) => Math.round((bs ?? 0) * 100);

const PROBLEMAS: Partial<Record<ErrorReparto | 'SIN_SALDO', string>> = {
  EXCEDIDO: 'Los pagos superan el total. Solo el efectivo recibe cambio.',
  PAGO_SOBRANTE: 'Sobra un pago: los demás ya cubren el total.',
  SIN_SALDO: 'Los pagos cubren todo: no queda nada para fiar.',
};

/** Con las mismas reglas que el servidor, que es quien decide. */
export function calcularPagos(
  total: number,
  pagos: PagoEditado[],
  metodos: MetodoPagoDisponible[],
  fiar: boolean,
): CalculoPagos {
  const porDefecto = metodos.find((m) => m.afectaEfectivo) ?? metodos[0] ?? null;
  const filas = pagos.map((pago): FilaPago => {
    const metodo = metodos.find((m) => m.id === pago.metodoId) ?? porDefecto;
    const efectivo = metodo?.afectaEfectivo ?? false;
    const implicito = !efectivo && !fiar && pagos.length === 1;
    return { pago, metodo, efectivo, implicito, importe: implicito ? total : pago.monto };
  });

  const entrantes = filas.map((f) =>
    f.efectivo ? { esEfectivo: true, montoRecibido: f.importe } : { esEfectivo: false, monto: f.importe },
  );
  const reparto = fiar ? repartirPagosParciales(total, entrantes) : repartirPagos(total, entrantes);

  const entregado = filas.reduce((suma, f) => suma + centavos(f.importe), 0);
  const falta = Math.max(0, centavos(total) - entregado) / 100;
  const completos = filas.every(
    (f) => f.metodo !== null && (f.importe ?? 0) > 0 && (!f.metodo.requiereReferencia || f.pago.referencia.trim() !== ''),
  );

  return {
    filas,
    falta,
    cambio: reparto.ok && 'cambio' in reparto ? reparto.cambio : 0,
    valido: reparto.ok && completos,
    problema: !reparto.ok && completos ? (PROBLEMAS[reparto.error] ?? null) : null,
    loQueFalta: (id) => {
      const otros = filas.reduce((suma, f) => (f.pago.id === id ? suma : suma + centavos(f.importe)), 0);
      const resto = Math.max(0, centavos(total) - otros) / 100;
      return resto > 0 ? resto : null;
    },
  };
}
