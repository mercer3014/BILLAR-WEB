'use client';

import { useMemo, useState, type ReactNode } from 'react';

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

  return (
    <div className="overflow-x-auto border border-[var(--lin)]">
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
                      className={`etiqueta flex min-h-[44px] w-full items-center gap-1 ${derecha ? 'justify-end text-right' : 'text-left'}`}
                      onClick={() => alternar(c.id, c)}
                    >
                      {c.titulo}
                      {ordenActivo ? (orden.asc ? ' ↑' : ' ↓') : null}
                    </button>
                  ) : (
                    <span className={`etiqueta flex min-h-[44px] items-center ${derecha ? 'justify-end' : ''}`}>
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
  );
}