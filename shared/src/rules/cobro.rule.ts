/**
 * Reparto de uno o varios pagos sobre el total de una cuenta. Función pura:
 * el navegador la usa para mostrar el cambio y el servidor para registrar el cobro.
 */

export interface PagoEntrante {
  /** El método afecta el efectivo de la caja: es el único que puede dar cambio. */
  esEfectivo: boolean;
  /** Lo que se aplica a la cuenta (obligatorio si no es efectivo). */
  monto?: number | null;
  /** Efectivo entregado por el cliente. */
  montoRecibido?: number | null;
}

export interface PagoAplicado {
  monto: number;
  montoRecibido: number | null;
  cambio: number;
}

export type ErrorReparto =
  /** Los pagos no cubren el total. */
  | 'INSUFICIENTE'
  /** Un pago supera lo que falta (solo el efectivo recibido puede ser mayor). */
  | 'EXCEDIDO'
  /** Un pago llegó sin importe. */
  | 'FALTA_MONTO'
  /** Hay pagos de más: cuenta sin saldo o dos pagos en efectivo. */
  | 'PAGO_SOBRANTE';

export type ResultadoReparto =
  | { ok: true; pagos: PagoAplicado[]; cambio: number }
  | { ok: false; error: ErrorReparto };

const aCentavos = (bs: number) => Math.round(bs * 100);

/**
 * Los pagos que no son en efectivo se aplican por su monto exacto; el efectivo cubre lo que falta
 * y devuelve la diferencia como cambio. El resultado conserva el orden de la entrada.
 * La suma de lo aplicado es siempre igual al total.
 */
export function repartirPagos(total: number, pagos: PagoEntrante[]): ResultadoReparto {
  const totalCentavos = aCentavos(total);
  const falla = (error: ErrorReparto): ResultadoReparto => ({ ok: false, error });

  if (totalCentavos <= 0) {
    return pagos.length === 0 ? { ok: true, pagos: [], cambio: 0 } : falla('PAGO_SOBRANTE');
  }
  if (pagos.filter((p) => p.esEfectivo).length > 1) return falla('PAGO_SOBRANTE');

  let sinEfectivo = 0;
  for (const p of pagos) {
    if (p.esEfectivo) continue;
    if (p.monto == null || aCentavos(p.monto) <= 0) return falla('FALTA_MONTO');
    sinEfectivo += aCentavos(p.monto);
  }
  if (sinEfectivo > totalCentavos) return falla('EXCEDIDO');

  const resto = totalCentavos - sinEfectivo;
  const efectivo = pagos.find((p) => p.esEfectivo);
  if (!efectivo) {
    if (resto > 0) return falla('INSUFICIENTE');
  } else {
    if (resto === 0) return falla('PAGO_SOBRANTE');
    const entregado = efectivo.montoRecibido ?? efectivo.monto;
    if (entregado == null) return falla('FALTA_MONTO');
    if (aCentavos(entregado) < resto) return falla('INSUFICIENTE');
    // Si además se indica cuánto aplicar, tiene que ser justo lo que falta
    if (efectivo.montoRecibido != null && efectivo.monto != null) {
      if (aCentavos(efectivo.monto) < resto) return falla('INSUFICIENTE');
      if (aCentavos(efectivo.monto) > resto) return falla('EXCEDIDO');
    }
  }

  let cambioTotal = 0;
  const aplicados = pagos.map((p): PagoAplicado => {
    if (!p.esEfectivo) return { monto: aCentavos(p.monto as number) / 100, montoRecibido: null, cambio: 0 };
    const entregado = aCentavos((p.montoRecibido ?? p.monto) as number);
    cambioTotal = entregado - resto;
    return { monto: resto / 100, montoRecibido: entregado / 100, cambio: cambioTotal / 100 };
  });

  return { ok: true, pagos: aplicados, cambio: cambioTotal / 100 };
}
