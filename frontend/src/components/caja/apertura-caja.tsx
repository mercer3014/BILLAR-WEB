'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { CajaDisponible, DenominacionCaja } from '@taco/shared';
import { ContadorDenominaciones } from '@/components/caja/contador-denominaciones';
import { Boton } from '@/components/ui/boton';
import { CamposCompactos } from '@/components/ui/campo';
import { avisar, confirmar } from '@/components/ui/dialogo';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { useInvalidarCaja } from '@/hooks/use-caja';
import { abrirTurno } from '@/services/caja.service';
import { lineasDeConteo, totalDeCantidades, type CantidadesConteo } from '@/utils/caja-vista';
import { formatoBs } from '@/utils/formato';

type Props = {
  cajas: CajaDisponible[];
  denominaciones: DenominacionCaja[];
};

/** Sin turno: se cuenta el fondo y se abre la caja. */
export function AperturaCaja({ cajas, denominaciones }: Props) {
  const invalidar = useInvalidarCaja();
  const [cajaId, setCajaId] = useState<string | null>(null);
  const [cantidades, setCantidades] = useState<CantidadesConteo>({});
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const caja = cajas.find((c) => c.id === cajaId) ?? cajas[0];
  const total = totalDeCantidades(denominaciones, cantidades);

  if (!caja) {
    return (
      <p className="py-16 text-center text-[var(--sec)]">
        Esta sucursal no tiene una caja configurada. Pide a quien administra el sistema que cree una.
      </p>
    );
  }

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    enCurso.current = true;
    try {
      const seguro = await confirmar({
        titulo: 'Abrir caja',
        mensaje:
          total > 0
            ? `${caja.nombre}: fondo inicial contado ${formatoBs(total)}.`
            : `${caja.nombre}: el conteo está en cero, la caja abre sin fondo.`,
        confirmarTexto: 'Abrir caja',
      });
      if (!seguro) return;
      setEnviando(true);
      await abrirTurno({ cajaId: caja.id, conteo: lineasDeConteo(denominaciones, cantidades) });
      invalidar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se abrió la caja', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void enviar(e)} className="mx-auto flex w-full max-w-[64rem] flex-col gap-3">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="etiqueta texto-secundario">Caja cerrada</p>
          <h2 className="titulo-md">Abrir caja</h2>
          <p className="text-xs text-[var(--sec)]">
            Cuenta el dinero con el que empiezas (el cambio de la gaveta), billete por billete. El total se calcula solo.
          </p>
        </div>

        <dl className="flex flex-wrap gap-2 text-sm">
          <div className="flex items-baseline gap-2 rounded-sm border border-[var(--lin)] bg-[var(--sup)] px-3 py-1.5">
            <dt className="etiqueta text-[var(--sec)]">Fondo habitual</dt>
            <dd className="cifras-md">{formatoBs(caja.fondoEstandar)}</dd>
          </div>
          {caja.fondoAnterior !== null ? (
            <div className="flex items-baseline gap-2 rounded-sm border border-[var(--lin)] bg-[var(--sup)] px-3 py-1.5">
              <dt className="etiqueta text-[var(--sec)]">Turno anterior</dt>
              <dd className="cifras-md">{formatoBs(caja.fondoAnterior)}</dd>
            </div>
          ) : null}
        </dl>
      </header>

      {cajas.length > 1 ? (
        <FilaDesplazable etiqueta="Seleccionar caja" className="self-start">
          <div className="inline-flex flex-nowrap overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)]" role="group" aria-label="Caja">
            {cajas.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === caja.id}
                disabled={enviando}
                onClick={() => setCajaId(c.id)}
                className={[
                  'min-h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--linf)] px-4 text-sm font-semibold first:border-l-0',
                  c.id === caja.id ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                ].join(' ')}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        </FilaDesplazable>
      ) : null}

      <div className="rounded-md border border-[var(--linf)] bg-[var(--sup)] p-3">
        <CamposCompactos>
          <ContadorDenominaciones
            denominaciones={denominaciones}
            cantidades={cantidades}
            onCambio={(id, v) => setCantidades((previas) => ({ ...previas, [id]: v }))}
            disabled={enviando}
          />
        </CamposCompactos>
      </div>

      {/* Pegado abajo (sobre la navegación del teléfono) para ver el total mientras se cuenta */}
      <div className="sticky bottom-[56px] z-10 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--linf)] bg-[var(--ele)] px-3 py-2 lg:bottom-0">
        <p className="flex items-baseline gap-3">
          <span className="etiqueta texto-secundario">Total contado</span>
          <output className="cifras-lg" aria-live="polite">
            {formatoBs(total)}
          </output>
        </p>
        <Boton type="submit" variante="primario" altoExtra className="!px-6" disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Abriendo…' : 'Abrir caja'}
        </Boton>
      </div>
    </form>
  );
}
