'use client';

import type { VentaMetodo } from '@taco/shared';
import { formatoBs } from '@/utils/formato';

const ANCHO = 420;
const ALTO = 200;
const MARGEN = { arriba: 12, derecha: 8, abajo: 48, izquierda: 8 };
const ANCHO_BARRA = 36;

export function GraficoBarrasMetodos({ ventas }: { ventas: VentaMetodo[] }) {
  if (ventas.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[var(--sec)]">No hay cobros en este rango.</p>
    );
  }

  const totales = ventas.map((v) => v.confirmado.total + v.pendiente.total);
  const max = Math.max(...totales, 1);
  const altoUtil = ALTO - MARGEN.arriba - MARGEN.abajo;
  const anchoUtil = ANCHO - MARGEN.izquierda - MARGEN.derecha;
  const paso = anchoUtil / ventas.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--sec)]" aria-hidden="true">
        <span className="flex items-center gap-2">
          <span className="inline-block size-3 bg-[var(--neon)]" />
          Confirmado
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block size-3 bg-[var(--pausada)]" />
          Pendiente
        </span>
      </div>
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        className="h-auto w-full max-w-[28rem]"
        aria-hidden="true"
      >
        {ventas.map((v, i) => {
          const total = totales[i] ?? 0;
          const h = (total / max) * altoUtil;
          const x = MARGEN.izquierda + paso * i + (paso - ANCHO_BARRA) / 2;
          const y = MARGEN.arriba + altoUtil - h;
          const conf = v.confirmado.total;
          const pend = v.pendiente.total;
          const hConf = total > 0 ? (conf / total) * h : 0;
          return (
            <g key={v.codigo}>
              {pend > 0 ? (
                <rect x={x} y={y} width={ANCHO_BARRA} height={h - hConf} fill="var(--pausada)" />
              ) : null}
              <rect
                x={x}
                y={y + (h - hConf)}
                width={ANCHO_BARRA}
                height={hConf}
                fill="var(--neon)"
              />
              <text
                x={x + ANCHO_BARRA / 2}
                y={ALTO - 16}
                textAnchor="middle"
                className="fill-[var(--sec)] text-[10px]"
              >
                {v.nombre.length > 8 ? v.nombre.slice(0, 7) + '…' : v.nombre}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>Ventas por método de pago</caption>
        <thead>
          <tr>
            <th scope="col">Método</th>
            <th scope="col">Confirmado</th>
            <th scope="col">Pendiente</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {ventas.map((v) => (
            <tr key={v.codigo}>
              <td>{v.nombre}</td>
              <td>{formatoBs(v.confirmado.total)}</td>
              <td>{formatoBs(v.pendiente.total)}</td>
              <td>{formatoBs(v.confirmado.total + v.pendiente.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}