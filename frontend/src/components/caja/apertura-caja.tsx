'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { CajaDisponible, DenominacionCaja } from '@taco/shared';
import { ContadorDenominaciones } from '@/components/caja/contador-denominaciones';
import { Boton } from '@/components/ui/boton';
import { avisar, confirmar } from '@/components/ui/dialogo';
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
    <form noValidate onSubmit={(e) => void enviar(e)} className="mx-auto flex w-full max-w-[44rem] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="titulo-lg">Abrir caja</h2>
        <p className="text-[var(--sec)]">Cuenta el fondo por billete y moneda. El total se calcula solo.</p>
      </header>

      {cajas.length > 1 ? (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Caja">
          {cajas.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={c.id === caja.id}
              disabled={enviando}
              onClick={() => setCajaId(c.id)}
              className={[
                'min-h-11 border border-[var(--linf)] px-2 text-sm font-semibold',
                c.id === caja.id ? 'bg-[var(--txt)] text-[var(--bg)]' : '',
              ].join(' ')}
            >
              {c.nombre}
            </button>
          ))}
        </div>
      ) : null}

      <dl className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
        <div className="flex gap-2">
          <dt className="text-[var(--sec)]">Fondo habitual</dt>
          <dd className="cifras-md">{formatoBs(caja.fondoEstandar)}</dd>
        </div>
        {caja.fondoAnterior !== null ? (
          <div className="flex gap-2">
            <dt className="text-[var(--sec)]">El turno anterior dejó</dt>
            <dd className="cifras-md">{formatoBs(caja.fondoAnterior)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="border border-[var(--linf)] bg-[var(--sup)] p-4">
        <ContadorDenominaciones
          denominaciones={denominaciones}
          cantidades={cantidades}
          onCambio={(id, v) => setCantidades((previas) => ({ ...previas, [id]: v }))}
          disabled={enviando}
        />
      </div>

      {/* Pegado abajo (sobre la navegación del teléfono) para ver el total mientras se cuenta */}
      <div className="sticky bottom-[56px] z-10 flex flex-wrap items-center justify-between gap-3 border border-[var(--linf)] bg-[var(--ele)] p-4 lg:bottom-0">
        <p className="flex flex-col">
          <span className="etiqueta texto-secundario">Total contado</span>
          <output className="cifras-xl" aria-live="polite">
            {formatoBs(total)}
          </output>
        </p>
        <Boton type="submit" variante="primario" altoExtra disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Abriendo…' : 'Abrir caja'}
        </Boton>
      </div>
    </form>
  );
}
