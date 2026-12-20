'use client';

import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import type { ClienteCredito } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { buscarClientes } from '@/services/clientes.service';
import { formatoBs } from '@/utils/formato';

/** Resultados visibles a la vez: la lista no lleva scroll propio. */
const MAX_RESULTADOS = 4;

type Props = {
  elegido: ClienteCredito | null;
  onElegir: (cliente: ClienteCredito | null) => void;
  disabled?: boolean;
};

/** Busca al cliente a quien fiar y muestra lo que ya debe y lo que se le puede fiar. */
export function BuscadorCliente({ elegido, onElegir, disabled }: Props) {
  const [texto, setTexto] = useState('');
  const buscar = useDeferredValue(texto.trim());
  const consulta = useQuery({
    queryKey: ['clientes', buscar],
    queryFn: () => buscarClientes(buscar),
    enabled: !elegido && buscar.length > 0,
    staleTime: 0,
  });

  if (elegido) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-sm border border-[var(--linf)] bg-[var(--ele)] py-0.5 pl-3 pr-1">
        <span className="min-w-0 flex-1 text-sm font-semibold">{elegido.nombre}</span>
        <Boton variante="fantasma" className="!px-2" onClick={() => onElegir(null)} disabled={disabled}>
          Cambiar cliente
        </Boton>
        <CifrasCredito cliente={elegido} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <CampoTexto etiqueta="Buscar cliente" buscador valor={texto} onCambio={setTexto} autoComplete="off" disabled={disabled} />
      {buscar.length === 0 ? null : consulta.isError ? (
        <div className="flex flex-col items-start gap-2" role="alert">
          <p className="text-sm text-[var(--sec)]">{consulta.error.message}</p>
          <Boton onClick={() => void consulta.refetch()}>Reintentar</Boton>
        </div>
      ) : consulta.isPending ? (
        <p className="text-sm text-[var(--sec)]" aria-busy="true">
          Buscando…
        </p>
      ) : consulta.data.length === 0 ? (
        <p className="text-sm text-[var(--sec)]">Ningún cliente coincide.</p>
      ) : (
        <ul className="overflow-hidden rounded-md border border-[var(--lin)]" aria-label="Clientes">
          {consulta.data.slice(0, MAX_RESULTADOS).map((c) => (
            <li key={c.id} className="border-b border-[var(--lin)] last:border-b-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onElegir(c)}
                title={c.telefono ? `${c.nombre} · ${c.telefono}` : c.nombre}
                className="flex min-h-[var(--control-h)] w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left transition-colors hover:bg-[var(--ele)] disabled:cursor-not-allowed"
              >
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.nombre}</span>
                <span
                  className={[
                    'shrink-0 text-xs tabular-nums',
                    c.saldoPendiente > 0 ? 'text-[var(--ocupada)]' : 'text-[var(--sec)]',
                  ].join(' ')}
                >
                  {c.limiteCredito > 0
                    ? c.saldoPendiente > 0
                      ? `Debe ${formatoBs(c.saldoPendiente)}`
                      : `Disp. ${formatoBs(c.disponible)}`
                    : 'Sin crédito'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CifrasCredito({ cliente }: { cliente: ClienteCredito }) {
  return (
    <dl className="flex w-full flex-wrap gap-x-3 gap-y-0.5 pb-1 text-xs">
      {(
        [
          ['Límite', cliente.limiteCredito],
          ['Debe', cliente.saldoPendiente],
          ['Disponible', cliente.disponible],
        ] as const
      ).map(([titulo, monto]) => (
        <div key={titulo} className="flex min-w-0 items-baseline gap-1">
          <dt className="text-[var(--sec)]">{titulo}</dt>
          <dd className="cifras-sm break-words">{formatoBs(monto)}</dd>
        </div>
      ))}
    </dl>
  );
}
