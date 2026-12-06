'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';

export type ColumnaTabla<T> = {
  id: string;
  titulo: string;
  alinear?: 'izquierda' | 'derecha';
  valor: (fila: T) => ReactNode;
  orden?: (a: T, b: T) => number;
};

type Orden = { id: string; asc: boolean } | null;

export function TablaReporte<T extends object>({
  filas,
  columnas,
  vacio,
  minAnchoTabla = '20rem',
}: {
  filas: T[];
  columnas: ColumnaTabla<T>[];
  vacio: string;
  /** Ancho mínimo de la tabla (p. ej. `38rem` si hay ≥ 5 columnas). */
  minAnchoTabla?: string;
}) {
  const [orden, setOrden] = useState<Orden>(null);

  const listado = useMemo(() => {
    if (!orden) return filas;
    const col = columnas.find((c) => c.id === orden.id);
    if (!col?.orden) return filas;
    const copia = [...filas];
    copia.sort((a, b) => (orden.asc ? col.orden!(a, b) : col.orden!(b, a)));
    return copia;
  }, [filas, columnas, orden]);

  if (filas.length === 0) {
    return <p className="py-4 text-center text-sm text-[var(--sec)]">{vacio}</p>;
  }

  const alternar = (id: string, col: ColumnaTabla<T>) => {
    if (!col.orden) return;
    setOrden((prev) => (prev?.id === id ? { id, asc: !prev.asc } : { id, asc: false }));
  };

  const ordenables = columnas.filter((c) => c.orden);

  return (
    <div className="min-w-0">
      {ordenables.length > 0 ? (
        <FilaDesplazable etiqueta="Ordenar filas" className="mb-2 md:hidden">
          <div className="inline-flex flex-nowrap overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)]" role="group" aria-label="Ordenar filas">
            {ordenables.map((c) => {
              const activo = orden?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={activo}
                  className={[
                    'min-h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--linf)] px-3 text-sm font-semibold first:border-l-0',
                    activo ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                  ].join(' ')}
                  onClick={() => alternar(c.id, c)}
                >
                  {c.titulo}
                  {activo ? (orden.asc ? ' ↑' : ' ↓') : ''}
                </button>
              );
            })}
          </div>
        </FilaDesplazable>
      ) : null}

      <ul className="flex flex-col gap-2 md:hidden">
        {listado.map((fila, i) => (
          <li key={i} className="flex min-w-0 flex-col gap-1 rounded-md border border-[var(--lin)] bg-[var(--sup)] px-3 py-2">
            {columnas.map((c) => (
              <div key={c.id} className="flex min-w-0 items-baseline justify-between gap-3 text-sm">
                <span className="etiqueta shrink-0 text-[var(--sec)]">{c.titulo}</span>
                <span className={`min-w-0 break-words text-right ${c.alinear === 'derecha' ? 'tabular-nums' : ''}`}>
                  {c.valor(fila)}
                </span>
              </div>
            ))}
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-md border border-[var(--lin)] md:block">
      <table
        className="w-full border-collapse text-sm"
        style={{ minWidth: minAnchoTabla }}
      >
        <thead>
          <tr className="border-b border-[var(--lin)] bg-[var(--ele)]">
            {columnas.map((c) => {
              const derecha = c.alinear === 'derecha';
              const ordenActivo = orden?.id === c.id;
              const ariaSort = c.orden
                ? ordenActivo
                  ? orden.asc
                    ? 'ascending'
                    : 'descending'
                  : 'none'
                : undefined;
              return (
                <th
                  key={c.id}
                  scope="col"
                  aria-sort={ariaSort}
                  className={`px-3 py-0 font-normal text-[var(--sec)] ${derecha ? 'text-right' : 'text-left'}`}
                >
                  {c.orden ? (
                    <button
                      type="button"
                      className={`etiqueta flex min-h-[var(--control-h)] w-full items-center gap-1 ${derecha ? 'justify-end text-right' : 'text-left'}`}
                      onClick={() => alternar(c.id, c)}
                    >
                      {c.titulo}
                      {ordenActivo ? (orden.asc ? ' ↑' : ' ↓') : null}
                    </button>
                  ) : (
                    <span className={`etiqueta flex min-h-[var(--control-h)] items-center ${derecha ? 'justify-end' : ''}`}>
                      {c.titulo}
                    </span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {listado.map((fila, i) => (
            <tr key={i} className="h-11 border-b border-[var(--lin)] last:border-b-0 hover:bg-[var(--ele)]/40">
              {columnas.map((c) => (
                <td
                  key={c.id}
                  className={`px-3 py-2 ${c.alinear === 'derecha' ? 'text-right tabular-nums' : ''}`}
                >
                  {c.valor(fila)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}