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
    <header className="relative z-30 flex min-h-[64px] lg:sticky lg:top-0 shrink-0 flex-wrap items-center gap-2 border-b border-[var(--lin)] bg-[var(--bg)] px-3 py-2 lg:px-4">
      {/* En teléfono la sucursal va debajo del título para no chocar con el menú de usuario */}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
        <h1 className="titulo-lg max-w-full truncate">{titulo}</h1>
        <SelectorSucursal />
      </div>

      <div className="order-3 flex w-full min-w-0 max-w-full flex-col gap-0 border-t border-[var(--lin)] pt-2 sm:border-0 sm:pt-0 xl:order-none xl:w-auto">
        <div className="flex w-full min-w-0 flex-wrap items-stretch gap-0 max-sm:gap-2 sm:flex-nowrap">
          <Metrica
            etiqueta="Por cobrar"
            valor={porCobrar}
            destacado={Boolean(resumen)}
            className="max-sm:flex-1"
            alPulsar={() => panelPorCobrar.abrir()}
            pulsable
          />
          <Metrica etiqueta="Mesas" valor={mesas} className="max-sm:flex-1" />
          {sinCajaAbierta ? (
            <Link
              href="/caja"
              className="flex min-h-[44px] items-center border-l border-[var(--lin)] px-4 text-sm font-semibold text-[var(--sec)] underline-offset-2 hover:text-[var(--txt)] hover:underline max-sm:border-0 max-sm:px-2"
            >
              Sin caja abierta
            </Link>
          ) : null}
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <CampanaAlertas />
        <MenuUsuario />
        <InterruptorTema />
        <time className="cifras-md hidden pl-2 sm:block" dateTime={hora || undefined}>
          {hora}
        </time>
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
  const cuerpo = (
    <>
      <span className="etiqueta texto-secundario">{etiqueta}</span>
      <span
        className={[
          'cifras-md min-w-0 break-words text-lg',
          destacado ? 'texto-acento' : '',
          secundario ? 'text-[var(--sec)]' : '',
        ].join(' ')}
      >
        {valor}
      </span>
    </>
  );
  const clases = [
    'flex min-w-0 flex-col gap-0 border-l border-[var(--lin)] px-4 first:border-0 max-sm:border-0 max-sm:px-2',
    className,
  ].join(' ');
  if (pulsable && alPulsar) {
    return (
      <button
        type="button"
        className={[clases, 'min-h-[44px] rounded-sm text-left hover:bg-[var(--ele)]'].join(' ')}
        onClick={alPulsar}
        aria-label={`Ver cuentas ${etiqueta.toLowerCase()}`}
      >
        {cuerpo}
      </button>
    );
  }
  return <div className={clases}>{cuerpo}</div>;
}