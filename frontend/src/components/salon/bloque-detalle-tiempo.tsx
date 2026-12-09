'use client';

import {
  calcularCobroTiempo,
  desgloseTiempoMesa,
  type EntradaCalculoTiempo,
  type LineaDesgloseTiempo,
  type PartidaEnCurso,
} from '@taco/shared';
import { useAhoraServidor } from '@/hooks/use-ahora-servidor';
import { entradaCalculoDesdePartida } from '@/utils/salon-vista';
import { formatoBs, formatoDuracion } from '@/utils/formato';

type Props = {
  partida: PartidaEnCurso | null | undefined;
  desfaseMs: number;
  /** Si el total ya viene del servidor (cuenta cerrada o snapshot). */
  totalTiempo?: number;
  className?: string;
};

/** Desglose contratado / extra (FIJO) o franjas (LIBRE) del cobro por tiempo. */
export function BloqueDetalleTiempo({ partida, desfaseMs, totalTiempo, className }: Props) {
  const ahora = useAhoraServidor(partida ?? null, desfaseMs);
  if (!partida || !partida.tarifaAplicada) return null;

  const entrada: EntradaCalculoTiempo = entradaCalculoDesdePartida(partida, ahora);
  const resultado = calcularCobroTiempo(entrada);
  const desglose = desgloseTiempoMesa(entrada, resultado);
  if (desglose.lineas.length === 0) return null;

  const total = totalTiempo ?? desglose.totalMonto;

  return (
    <div
      className={[
        'flex flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] px-3 py-2.5 text-sm',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <p className="etiqueta text-[var(--sec)]">Detalle del tiempo</p>
      <dl className="flex flex-col gap-1.5">
        {desglose.lineas.map((linea: LineaDesgloseTiempo, i: number) => {
          if (linea.tipo === 'contratado') {
            return (
              <div key={i} className="flex justify-between gap-3">
                <dt>Tiempo contratado ({formatoDuracion(linea.minutos)})</dt>
                <dd className="cifras-sm shrink-0">{formatoBs(linea.monto)}</dd>
              </div>
            );
          }
          if (linea.tipo === 'extra') {
            return (
              <div key={i} className="flex justify-between gap-3 texto-acento">
                <dt>Extra ({formatoDuracion(linea.minutos)})</dt>
                <dd className="cifras-sm shrink-0">{formatoBs(linea.monto)}</dd>
              </div>
            );
          }
          return (
            <div key={i} className="flex justify-between gap-3 text-xs text-[var(--sec)]">
              <dt className="min-w-0">
                {linea.franja} · {linea.minutos} min · {formatoBs(linea.precioHora)}/h
              </dt>
              <dd className="cifras-sm shrink-0">{formatoBs(linea.monto)}</dd>
            </div>
          );
        })}
        <div className="flex justify-between gap-3 border-t border-[var(--lin)] pt-1.5 font-semibold">
          <dt>Total tiempo</dt>
          <dd className="cifras-md shrink-0">{formatoBs(total)}</dd>
        </div>
      </dl>
    </div>
  );
}