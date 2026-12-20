'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import type { EstadoDiferencia, ReporteCaja } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { avisar } from '@/components/ui/dialogo';
import { api } from '@/services/api';
import { ESTADO_ARQUEO, formatoConSigno, formatoDia } from '@/utils/caja-vista';
import { formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

/**
 * Respuesta de `GET /caja/historial` (backend `caja.service.ts`).
 * TODO: mover a `@taco/shared` junto con los demás tipos de caja.
 */
export interface TurnoCerradoCaja {
  turnoId: string;
  numero: number;
  caja: string;
  cajero: string;
  cerradoPor: string | null;
  fechaOperativa: string;
  abiertoEn: string;
  cerradoEn: string | null;
  estado: 'CERRADO' | 'CERRADO_CON_DIFERENCIA';
  fondoInicial: number;
  esperado: number | null;
  contado: number | null;
  diferencia: number | null;
  estadoDiferencia: EstadoDiferencia | null;
  dentroTolerancia: boolean | null;
}

interface PaginaHistorialCaja {
  turnos: TurnoCerradoCaja[];
  siguiente: string | null;
}

export const CLAVE_HISTORIAL_CAJA = ['caja', 'historial'] as const;

function obtenerHistorial(despues: string | null): Promise<PaginaHistorialCaja> {
  return api<PaginaHistorialCaja>(`/caja/historial${despues ? `?despues=${encodeURIComponent(despues)}` : ''}`);
}

function obtenerReporteDeTurno(turnoId: string): Promise<ReporteCaja> {
  return api<ReporteCaja>(`/caja/turnos/${turnoId}/reporte`);
}

/** Turnos cerrados de la sucursal: cuánto se esperaba, cuánto se contó y la diferencia. */
export function HistorialCajas({ onVerReporte }: { onVerReporte: (reporte: ReporteCaja) => void }) {
  const consulta = useInfiniteQuery({
    queryKey: CLAVE_HISTORIAL_CAJA,
    queryFn: ({ pageParam }) => obtenerHistorial(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima) => ultima.siguiente,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const [abriendo, setAbriendo] = useState<string | null>(null);

  const verCierre = async (turno: TurnoCerradoCaja) => {
    if (abriendo) return;
    setAbriendo(turno.turnoId);
    try {
      onVerReporte(await obtenerReporteDeTurno(turno.turnoId));
    } catch (err) {
      await avisar({
        titulo: 'No se pudo abrir el cierre',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setAbriendo(null);
    }
  };

  const turnos = consulta.data?.pages.flatMap((p) => p.turnos) ?? [];

  let cuerpo: ReactNode;
  if (consulta.isPending) {
    cuerpo = (
      <div className="flex flex-col gap-1.5 p-3" aria-busy="true" aria-label="Cargando el historial">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 animate-pulse rounded-sm bg-[var(--ele)]" />
        ))}
      </div>
    );
  } else if (consulta.isError) {
    cuerpo = (
      <div className="flex flex-col items-center gap-3 px-3 py-10 text-center" role="alert">
        <p className="text-sm text-[var(--sec)]">{consulta.error.message}</p>
        <Boton variante="primario" onClick={() => void consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    );
  } else if (turnos.length === 0) {
    cuerpo = (
      <p className="px-3 py-10 text-center text-sm text-[var(--sec)]">
        Todavía no se cerró ninguna caja en esta sucursal.
      </p>
    );
  } else {
    cuerpo = (
      <>
        {/* Escritorio: tabla */}
        <table className="hidden w-full text-sm md:table">
          <thead>
            <tr className="border-b border-[var(--lin)] text-left">
              <Th>Fecha</Th>
              <Th>Turno</Th>
              <Th>Cajero</Th>
              <Th derecha>Esperado</Th>
              <Th derecha>Contado</Th>
              <Th derecha>Diferencia</Th>
              <Th>
                <span className="sr-only">Acciones</span>
              </Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--lin)]">
            {turnos.map((t) => (
              <tr key={t.turnoId} className="hover:bg-[var(--ele)]">
                <td className="px-3 py-1.5 whitespace-nowrap">
                  {formatoDia(t.fechaOperativa)}
                  {t.cerradoEn ? (
                    <span className="block text-xs text-[var(--sec)]">cerró {formatoHora(t.cerradoEn)}</span>
                  ) : null}
                </td>
                <td className="px-3 py-1.5">
                  N.º {t.numero}
                  <span className="block text-xs text-[var(--sec)]">{t.caja}</span>
                </td>
                <td className="px-3 py-1.5">
                  {t.cajero}
                  {t.cerradoPor && t.cerradoPor !== t.cajero ? (
                    <span className="block text-xs text-[var(--sec)]">cerró {t.cerradoPor}</span>
                  ) : null}
                </td>
                <td className="cifras-sm px-3 py-1.5 text-right tabular-nums">{monto(t.esperado)}</td>
                <td className="cifras-sm px-3 py-1.5 text-right tabular-nums">{monto(t.contado)}</td>
                <td className="px-3 py-1.5 text-right">
                  <Diferencia turno={t} />
                </td>
                <td className="px-3 py-1.5 text-right">
                  <Boton
                    variante="fantasma"
                    onClick={() => void verCierre(t)}
                    disabled={abriendo !== null}
                    aria-busy={abriendo === t.turnoId}
                    aria-label={`Ver cierre del turno ${t.numero}`}
                  >
                    {abriendo === t.turnoId ? 'Abriendo…' : 'Ver cierre'}
                  </Boton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Teléfono: filas apiladas */}
        <ul className="divide-y divide-[var(--lin)] md:hidden">
          {turnos.map((t) => (
            <li key={t.turnoId}>
              <button
                type="button"
                onClick={() => void verCierre(t)}
                disabled={abriendo !== null}
                aria-busy={abriendo === t.turnoId}
                className="flex w-full items-start justify-between gap-3 px-3 py-2 text-left hover:bg-[var(--ele)] disabled:opacity-60"
              >
                <span className="min-w-0 text-sm">
                  <b>
                    {formatoDia(t.fechaOperativa)} · N.º {t.numero}
                  </b>
                  <span className="block text-xs text-[var(--sec)]">
                    {t.cajero} · {t.caja}
                  </span>
                  <span className="block text-xs text-[var(--sec)]">
                    Esperado {monto(t.esperado)} · contado {monto(t.contado)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <Diferencia turno={t} />
                </span>
              </button>
            </li>
          ))}
        </ul>

        {consulta.hasNextPage ? (
          <div className="flex justify-center border-t border-[var(--lin)] p-2">
            <Boton
              onClick={() => void consulta.fetchNextPage()}
              disabled={consulta.isFetchingNextPage}
              aria-busy={consulta.isFetchingNextPage}
            >
              {consulta.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
            </Boton>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <section
      aria-labelledby="titulo-historial-cajas"
      className="mx-auto w-full max-w-[88rem] overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)]"
    >
      <div className="flex flex-col gap-0.5 border-b border-[var(--lin)] px-3 py-2">
        <h2 id="titulo-historial-cajas" className="titulo-md">
          Historial de cajas
        </h2>
        <p className="text-xs text-[var(--sec)]">
          Cada turno cerrado: cuánto debía haber en la gaveta, cuánto se contó y si faltó o sobró. Toca uno para ver
          su cierre completo o reimprimirlo.
        </p>
      </div>
      {cuerpo}
    </section>
  );
}

function Th({ children, derecha = false }: { children: ReactNode; derecha?: boolean }) {
  return (
    <th scope="col" className={`etiqueta texto-secundario px-3 py-1.5 font-normal ${derecha ? 'text-right' : ''}`}>
      {children}
    </th>
  );
}

function monto(valor: number | null): string {
  return valor === null ? '—' : formatoBs(valor);
}

function Diferencia({ turno }: { turno: TurnoCerradoCaja }) {
  if (turno.diferencia === null || turno.estadoDiferencia === null) {
    return <span className="text-xs text-[var(--sec)]">Sin conteo</span>;
  }
  const estado = ESTADO_ARQUEO[turno.estadoDiferencia];
  return (
    <span className="inline-flex flex-col items-end">
      <span className="cifras-sm tabular-nums" style={{ color: estado.color }}>
        {formatoConSigno(turno.diferencia)}
      </span>
      <span className="text-xs" style={{ color: estado.color }}>
        {estado.texto}
      </span>
    </span>
  );
}
