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
    <svg
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      className="h-auto w-full max-w-[28rem]"
      role="img"
      aria-label="Ventas por método de pago"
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
            <title>{`${v.nombre}: ${formatoBs(total)}`}</title>
            {pend > 0 ? (
              <rect x={x} y={y} width={ANCHO_BARRA} height={h - hConf} fill="var(--pausada)" />
            ) : null}
            <rect
              x={x}
              y={y + (h - hConf)}
              width={ANCHO_BARRA}
              height={hConf}
              fill="var(--accion)"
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
  );
}