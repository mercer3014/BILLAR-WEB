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
}: {
  filas: T[];
  columnas: ColumnaTabla<T>[];
  vacio: string;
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
    return <p className="py-6 text-center text-sm text-[var(--sec)]">{vacio}</p>;
  }

  const alternar = (id: string, col: ColumnaTabla<T>) => {
    if (!col.orden) return;
    setOrden((prev) => (prev?.id === id ? { id, asc: !prev.asc } : { id, asc: false }));
  };

  return (
    <div className="overflow-x-auto border border-[var(--lin)]">
      <table className="w-full min-w-[20rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--lin)] bg-[var(--ele)]">
            {columnas.map((c) => (
              <th key={c.id} className="px-3 py-3 text-left font-normal text-[var(--sec)]">
                {c.orden ? (
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-1 text-left"
                    onClick={() => alternar(c.id, c)}
                  >
                    {c.titulo}
                    {orden?.id === c.id ? (orden.asc ? ' ↑' : ' ↓') : null}
                  </button>
                ) : (
                  <span className="flex min-h-11 items-center">{c.titulo}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {listado.map((fila, i) => (
            <tr key={i} className="border-b border-[var(--lin)] last:border-b-0">
              {columnas.map((c) => (
                <td
                  key={c.id}
                  className={`px-3 py-2.5 ${c.alinear === 'derecha' ? 'text-right tabular-nums' : ''}`}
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