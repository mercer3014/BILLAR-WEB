'use client';

import type { DetalleCuenta } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { formatoBs, formatoDuracion } from '@/utils/formato';

type Props = {
  detalle: DetalleCuenta;
  /** Sin permiso de descuento no se ofrece */
  onDescontarItem?: (item: { id: string; descripcion: string; subtotal: number }) => void;
};

/** Tiempo, consumo, descuentos, lo ya pagado y lo que falta. */
export function DesgloseCuenta({ detalle, onDescontarItem }: Props) {
  const { totales } = detalle;
  const partida = detalle.partidas.find((p) => p.estado === 'EN_JUEGO' || p.estado === 'PAUSADA');
  const consumos = detalle.items.filter((i) => i.tipo !== 'TIEMPO');
  const pagos = detalle.pagos.filter((p) => p.estado !== 'REVERTIDO');

  return (
    <dl className="flex flex-col gap-1.5">
      {detalle.cuentaOrigenNumero != null ? (
        <p className="text-sm text-[var(--sec)]">Dividida de la cuenta #{detalle.cuentaOrigenNumero}</p>
      ) : null}
      {partida || totales.tiempo > 0 ? (
        <Renglon
          titulo="Tiempo"
          monto={totales.tiempo}
          nota={
            partida
              ? `Jugado ${formatoDuracion(partida.minutosJugados)}${
                  partida.minutosCobrados === partida.minutosJugados
                    ? ''
                    : ` · se cobra ${formatoDuracion(partida.minutosCobrados)}`
                }`
              : undefined
          }
        />
      ) : null}

      <Renglon titulo="Consumo" monto={totales.consumo} />
      {consumos.map((i) => (
        <div key={i.id} className="flex items-center justify-between gap-3 pl-3 text-xs text-[var(--sec)]">
          <dt className="min-w-0 flex-1">
            {i.cantidad} × {i.descripcion}
            {i.descuento > 0 ? <span className="block">Descuento − {formatoBs(i.descuento)}</span> : null}
          </dt>
          <dd className="flex shrink-0 items-center gap-2">
            <span className="cifras-sm">{formatoBs(i.subtotal)}</span>
            {onDescontarItem ? (
              <Boton
                variante="fantasma"
                className="!px-2 !text-xs"
                aria-label={`Descuento a ${i.descripcion}`}
                onClick={() => onDescontarItem(i)}
              >
                Desc.
              </Boton>
            ) : null}
          </dd>
        </div>
      ))}

      {totales.descuento > 0 ? (
        <>
          <Renglon titulo="Descuento" monto={-totales.descuento} />
          {detalle.descuentos.map((d) => (
            <div key={d.id} className="flex justify-between gap-3 pl-3 text-xs text-[var(--sec)]">
              <dt className="min-w-0">
                {d.tipo === 'PORCENTAJE' ? `${d.valor} % · ` : ''}
                {d.motivo}
              </dt>
              <dd className="cifras-sm shrink-0">− {formatoBs(d.monto)}</dd>
            </div>
          ))}
        </>
      ) : null}

      {pagos.length > 0 ? (
        <>
          <Renglon titulo="Ya pagado" monto={-totales.pagado} />
          {pagos.map((p) => (
            <div key={p.id} className="flex justify-between gap-3 pl-3 text-xs text-[var(--sec)]">
              <dt className="min-w-0">
                {p.metodo.nombre}
                {p.estado === 'PENDIENTE' ? ' · por verificar' : p.estado === 'RECHAZADO' ? ' · rechazado' : ''}
              </dt>
              <dd className={`cifras-sm shrink-0 ${p.estado === 'RECHAZADO' ? 'line-through' : ''}`}>
                {formatoBs(p.monto)}
              </dd>
            </div>
          ))}
        </>
      ) : null}

      <div className="flex items-baseline justify-between gap-3 border-t border-[var(--linf)] pt-2">
        <dt className="titulo-md">{totales.pagado > 0 ? 'Falta cobrar' : 'Total'}</dt>
        <dd className="cifras-xl" aria-live="polite">
          {formatoBs(totales.saldo)}
        </dd>
      </div>
    </dl>
  );
}

function Renglon({ titulo, monto, nota }: { titulo: string; monto: number; nota?: string | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm font-semibold">
      <dt className="min-w-0">
        {titulo}
        {nota ? <span className="block text-xs font-normal text-[var(--sec)]">{nota}</span> : null}
      </dt>
      <dd className="cifras-md shrink-0">{monto < 0 ? `− ${formatoBs(-monto)}` : formatoBs(monto)}</dd>
    </div>
  );
}
