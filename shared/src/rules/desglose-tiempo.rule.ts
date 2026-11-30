import {
  calcularCobroTiempo,
  type EntradaCalculoTiempo,
  type ResultadoCalculoTiempo,
} from './tarifa.rule.js';

export type LineaDesgloseTiempo =
  | {
      tipo: 'contratado';
      minutos: number;
      monto: number;
    }
  | {
      tipo: 'extra';
      minutos: number;
      monto: number;
    }
  | {
      tipo: 'franja';
      franja: string;
      minutos: number;
      precioHora: number;
      monto: number;
    };

export type DesgloseTiempoMesa = {
  lineas: LineaDesgloseTiempo[];
  totalMonto: number;
};

/** Fin simulado en el que se han jugado exactamente `minutosObjetivo` minutos (con las mismas pausas). */
function finParaMinutosJugados(e: EntradaCalculoTiempo, minutosObjetivo: number): Date {
  if (minutosObjetivo <= 0) return e.inicio;
  const inicio = e.inicio.getTime();
  const finReal = e.fin.getTime();
  const pausas = e.pausas;

  const tramosJugados = (desde: number, hasta: number) => {
    const ordenadas = pausas
      .map((p) => ({
        desde: Math.max(p.inicio.getTime(), desde),
        hasta: Math.min(p.fin ? p.fin.getTime() : hasta, hasta),
      }))
      .filter((p) => p.hasta > p.desde)
      .sort((a, b) => a.desde - b.desde);
    let cursor = desde;
    let ms = 0;
    for (const pausa of ordenadas) {
      if (pausa.desde > cursor) ms += pausa.desde - cursor;
      cursor = Math.max(cursor, pausa.hasta);
    }
    ms += Math.max(0, hasta - cursor);
    return ms;
  };

  // Búsqueda binaria simple: el fin monotónico respecto a minutos jugados
  let bajo = inicio;
  let alto = finReal;
  while (alto - bajo > 1_000) {
    const medio = Math.floor((bajo + alto) / 2);
    const jugadoMs = tramosJugados(inicio, medio);
    if (Math.floor(jugadoMs / 60_000) < minutosObjetivo) bajo = medio;
    else alto = medio;
  }
  return new Date(alto);
}

/**
 * Desglose del cobro por tiempo: contratado + extra en FIJO/PREPAGO, o franjas en LIBRE si hay más de una.
 */
export function desgloseTiempoMesa(
  entrada: EntradaCalculoTiempo,
  resultado?: ResultadoCalculoTiempo,
): DesgloseTiempoMesa {
  const total = resultado ?? calcularCobroTiempo(entrada);
  const lineas: LineaDesgloseTiempo[] = [];

  if (
    entrada.modalidad !== 'LIBRE' &&
    (entrada.minutosContratados ?? 0) > 0
  ) {
    const contratados = entrada.minutosContratados ?? 0;
    const base = calcularCobroTiempo({
      ...entrada,
      fin: finParaMinutosJugados(entrada, contratados),
    });
    const extraMonto = Math.max(0, Math.round((total.monto - base.monto) * 100) / 100);
    lineas.push({ tipo: 'contratado', minutos: contratados, monto: base.monto });
    if (total.minutosExcedidos > 0 || extraMonto > 0) {
      lineas.push({
        tipo: 'extra',
        minutos: total.minutosExcedidos,
        monto: extraMonto,
      });
    }
  } else if (total.detalle.length > 1) {
    for (const d of total.detalle) {
      lineas.push({
        tipo: 'franja',
        franja: d.franja,
        minutos: d.minutos,
        precioHora: d.precioHora,
        monto: d.monto,
      });
    }
  }

  return { lineas, totalMonto: total.monto };
}