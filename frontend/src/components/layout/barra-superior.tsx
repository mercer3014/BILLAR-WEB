'use client';

import Link from 'next/link';
import { formatoHora } from '@/utils/fecha';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { CampanaAlertas } from '@/components/layout/campana-alertas';
import { MenuUsuario } from '@/components/layout/menu-usuario';
import { SelectorSucursal } from '@/components/layout/selector-sucursal';
import { useReloj } from '@/hooks/use-reloj';
import { useResumenBarras } from '@/hooks/use-resumen-barras';
import { formatoBs } from '@/utils/formato';
import { usePanelPorCobrar } from '@/components/layout/panel-por-cobrar';

type PropsBarraSuperior = {
  titulo: string;
};

/** Mientras no hay datos se muestra esto, nunca un cero inventado */
const SIN_DATO = '—';

export function BarraSuperior({ titulo }: PropsBarraSuperior) {
  const resumen = useResumenBarras({ sondear: true });
  const hora = useReloj(formatoHora);
  const panelPorCobrar = usePanelPorCobrar();

  const porCobrar = resumen ? formatoBs(resumen.metricas.porCobrar) : SIN_DATO;
  const mesas = resumen
    ? `${resumen.metricas.mesasEnUso} de ${resumen.metricas.mesasActivas} en uso`
    : SIN_DATO;
  const sinCajaAbierta = resumen !== undefined && resumen.turno === null;

  return (
    // En tablet las métricas bajan a otra fila para no recortar el título ni la sucursal.
    <header className="relative z-30 flex shrink-0 flex-wrap items-center gap-x-2 border-b border-[var(--lin)] bg-[var(--bg)] px-3 lg:sticky lg:top-0">
      <div className="flex h-[var(--alto-barra)] min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
        <h1 className="shrink-0 whitespace-nowrap text-base font-bold max-sm:sr-only">{titulo}</h1>
        <SelectorSucursal />
      </div>

      <div className="order-3 flex w-full min-w-0 items-center gap-1 border-t border-[var(--lin)] py-1 lg:order-none lg:w-auto lg:border-0 lg:py-0">
        <Metrica
          etiqueta="Por cobrar"
          valor={porCobrar}
          destacado={Boolean(resumen)}
          alPulsar={() => panelPorCobrar.abrir()}
          pulsable
        />
        <Metrica etiqueta="Mesas" valor={mesas} />
        {sinCajaAbierta ? (
          <Link
            href="/caja"
            className="flex h-8 items-center rounded-sm px-2 text-[0.8125rem] font-semibold text-[var(--sec)] underline-offset-2 hover:text-[var(--txt)] hover:underline"
          >
            Sin caja abierta
          </Link>
        ) : null}
      </div>

      <div className="flex h-[var(--alto-barra)] shrink-0 items-center gap-1.5 sm:gap-2">
        <time className="cifras-sm hidden px-1 text-[var(--sec)] md:block" dateTime={hora || undefined}>
          {hora}
        </time>
        <InterruptorTema />
        <CampanaAlertas />
        <MenuUsuario />
      </div>
    </header>
  );
}

function Metrica({
  etiqueta,
  valor,
  destacado,
  secundario,
  className = '',
  pulsable,
  alPulsar,
}: {
  etiqueta: string;
  valor: string;
  destacado?: boolean;
  secundario?: boolean;
  className?: string;
  pulsable?: boolean;
  alPulsar?: () => void;
}) {
  // Etiqueta y cifra en la misma línea: ocupa la mitad de alto que antes
  const cuerpo = (
    <>
      <span className="text-xs text-[var(--sec)]">{etiqueta}</span>
      <span
        className={[
          'cifras-sm min-w-0 truncate font-semibold',
          destacado ? 'texto-acento' : '',
          secundario ? 'text-[var(--sec)]' : '',
        ].join(' ')}
      >
        {valor}
      </span>
    </>
  );
  const clases = [
    'flex h-8 min-w-0 items-center gap-1.5 rounded-sm px-2 max-sm:flex-1 [@media(pointer:coarse)]:h-10',
    className,
  ].join(' ');
  if (pulsable && alPulsar) {
    return (
      <button
        type="button"
        className={[clases, 'text-left hover:bg-[var(--ele)]'].join(' ')}
        onClick={alPulsar}
        aria-label={`Ver cuentas ${etiqueta.toLowerCase()}`}
      >
        {cuerpo}
      </button>
    );
  }
  return <div className={clases}>{cuerpo}</div>;
}
