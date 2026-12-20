'use client';

import type { VentaMetodo } from '@taco/shared';
import { formatoBs } from '@/utils/formato';

export function GraficoBarrasMetodos({ ventas }: { ventas: VentaMetodo[] }) {
  if (ventas.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[var(--sec)]">No hay cobros en este rango.</p>
    );
  }

  const totales = ventas.map((v) => v.confirmado.total + v.pendiente.total);
  const max = Math.max(...totales, 1);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--sec)]" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-[var(--neon)]" />
          Confirmado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-[var(--pausada)]" />
          Pendiente
        </span>
      </div>

      <ul className="flex flex-col gap-2" aria-hidden="true">
        {ventas.map((v, i) => {
          const total = totales[i] ?? 0;
          const pctConf = (v.confirmado.total / max) * 100;
          const pctPend = (v.pendiente.total / max) * 100;
          return (
            <li key={v.codigo} className="flex flex-col gap-1">
              <div className="flex min-w-0 flex-col gap-0.5 text-xs sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                <span className="min-w-0 truncate font-semibold text-[var(--txt)]">{v.nombre}</span>
                <span className="cifras-sm min-w-0 break-words tabular-nums text-[var(--sec)] sm:text-right">
                  <strong className="text-[var(--txt)]">{formatoBs(total)}</strong>
                  {v.pendiente.cantidad > 0 ? ` (${formatoBs(v.pendiente.total)} pend.)` : ''}
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--ele)]">
                {pctConf > 0 ? (
                  <span className="block h-full bg-[var(--neon)]" style={{ width: `${pctConf}%` }} />
                ) : null}
                {pctPend > 0 ? (
                  <span className="block h-full bg-[var(--pausada)]" style={{ width: `${pctPend}%` }} />
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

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