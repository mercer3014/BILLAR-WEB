'use client';

import { useState } from 'react';
import { ETIQUETA_CLASE_MERMA } from '@taco/shared';
import { formatoStock } from '@/components/productos/apoyo';
import { Icono } from '@/components/ui/icono';
import { useMermasTurno } from '@/hooks/use-mermas';
import { formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';
import { ICONO_CLASE_MERMA } from './clases-merma';

type Props = {
  turnoId: string;
  habilitado?: boolean;
};

/** Tarjeta en Caja: total valorizado de mermas del turno, desglose por clase y lista desplegable. */
export function TarjetaMermasTurno({ turnoId, habilitado = true }: Props) {
  const [abierto, setAbierto] = useState(false);
  const consulta = useMermasTurno(turnoId, habilitado);
  const datos = consulta.data;
  const clasesActivas = datos?.porClase.filter((c) => c.cantidadRegistros > 0) ?? [];

  return (
    <section className="min-w-0 overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)]" aria-label="Mermas del turno">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
        <div className="flex items-baseline gap-2">
          <h3 className="etiqueta texto-secundario">Mermas del turno</h3>
          {datos && datos.totalRegistros > 0 ? (
            <span className="text-xs text-[var(--sec)]">
              ({datos.totalRegistros} {datos.totalRegistros === 1 ? 'registro' : 'registros'})
            </span>
          ) : null}
        </div>
        <span
          className="cifras-md shrink-0 tabular-nums"
          style={datos && datos.totalCosto > 0 ? { color: 'var(--ocupada)' } : undefined}
        >
          {datos ? formatoBs(datos.totalCosto) : '—'}
        </span>
      </div>

      {consulta.isPending ? (
        <p className="px-3 py-3 text-xs text-[var(--sec)]">Cargando mermas…</p>
      ) : consulta.error ? (
        <p className="px-3 py-3 text-xs text-[var(--sec)]">No se pudieron cargar las mermas.</p>
      ) : !datos || datos.totalRegistros === 0 ? (
        <p className="px-3 py-3 text-sm text-[var(--sec)]">Sin mermas registradas en este turno.</p>
      ) : (
        <div className="flex flex-col">
          <dl className="divide-y divide-[var(--lin)] px-3 text-xs">
            {clasesActivas.map((c) => (
              <div key={c.clase} className="flex items-center justify-between gap-2 py-2">
                <dt className="flex min-w-0 items-center gap-1.5 text-[var(--txt)]">
                  <Icono nombre={ICONO_CLASE_MERMA[c.clase]} tamano={14} className="text-[var(--sec)]" />
                  <span className="truncate">{ETIQUETA_CLASE_MERMA[c.clase]}</span>
                  <span className="text-[var(--sec)]">· {formatoStock(c.unidades)} u</span>
                </dt>
                <dd className="cifras-sm shrink-0 tabular-nums">{formatoBs(c.costoTotal)}</dd>
              </div>
            ))}
          </dl>

          <button
            type="button"
            aria-expanded={abierto}
            onClick={() => setAbierto((v) => !v)}
            className="flex min-h-[var(--control-h)] w-full items-center justify-between gap-2 border-t border-[var(--lin)] bg-[var(--ele)] px-3 text-xs font-semibold text-[var(--txt)] hover:bg-[var(--bg)]"
          >
            <span>{abierto ? 'Ocultar detalle' : `Ver detalle (${datos.items.length})`}</span>
            <Icono
              nombre="chevron-abajo"
              tamano={16}
              className={abierto ? 'rotate-180 transition-transform' : 'transition-transform'}
            />
          </button>

          {abierto ? (
            <ul className="divide-y divide-[var(--lin)] border-t border-[var(--lin)]">
              {datos.items.map((m) => (
                <li key={m.id} className="flex min-h-[var(--control-h)] items-center justify-between gap-3 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--txt)]">
                      {formatoStock(m.cantidad)} {m.unidadAbreviatura} · {m.productoNombre}
                    </p>
                    <p className="break-words text-xs text-[var(--sec)]">
                      {formatoHora(m.fecha)} · {ETIQUETA_CLASE_MERMA[m.clase]} · {m.usuario}
                      {m.nota ? ` · ${m.nota}` : ''}
                    </p>
                  </div>
                  <span className="cifras-sm shrink-0 tabular-nums text-[var(--ocupada)]">
                    {formatoBs(m.costoTotal)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </section>
  );
}
