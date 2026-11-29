'use client';

import { formatoHora } from '@/utils/fecha';
import { useState } from 'react';
import { Icono } from '@/components/ui/icono';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { MenuUsuario } from '@/components/layout/menu-usuario';
import { SelectorSucursal } from '@/components/layout/selector-sucursal';
import { useReloj } from '@/hooks/use-reloj';
import { useResumenBarras } from '@/hooks/use-resumen-barras';
import { formatoBs } from '@/utils/formato';

type PropsBarraSuperior = {
  titulo: string;
};

/** Mientras no hay datos se muestra esto, nunca un cero inventado */
const SIN_DATO = '—';

export function BarraSuperior({ titulo }: PropsBarraSuperior) {
  const resumen = useResumenBarras({ sondear: true });
  const hora = useReloj(formatoHora);
  const [metricasExtraAbiertas, setMetricasExtraAbiertas] = useState(false);

  const porCobrar = resumen ? formatoBs(resumen.metricas.porCobrar) : SIN_DATO;
  const mesas = resumen
    ? `${resumen.metricas.mesasEnUso} de ${resumen.metricas.mesasActivas} en uso`
    : SIN_DATO;
  let turnoTexto = SIN_DATO;
  if (resumen) {
    turnoTexto = resumen.turno
      ? `${resumen.turno.caja} · ${formatoHora(resumen.turno.abiertoEn)}`
      : 'Sin turno';
  }

  return (
    <header className="relative z-[2] flex min-h-[64px] shrink-0 flex-wrap items-center gap-2 border-b border-[var(--lin)] bg-[var(--bg)] px-4 py-2 lg:px-6">
      {/* En teléfono la sucursal va debajo del título para no chocar con el menú de usuario */}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
        <h1 className="titulo-lg max-w-full truncate">{titulo}</h1>
        <SelectorSucursal />
      </div>

      <div className="order-3 flex w-full min-w-0 flex-col gap-0 border-t border-[var(--lin)] pt-2 sm:border-0 sm:pt-0 xl:order-none xl:w-auto">
        <div className="flex w-full min-w-0 flex-wrap items-stretch gap-0 max-sm:gap-2 sm:flex-nowrap">
          <Metrica etiqueta="Por cobrar" valor={porCobrar} destacado={Boolean(resumen)} className="max-sm:flex-1" />
          <Metrica etiqueta="Mesas" valor={mesas} className="max-sm:flex-1" />
          <Metrica etiqueta="Turno" valor={turnoTexto} secundario className="max-sm:hidden sm:flex" />
          <button
            type="button"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-[var(--linf)] px-2 text-sm font-semibold sm:hidden"
            aria-expanded={metricasExtraAbiertas}
            aria-controls="barra-metricas-extra"
            onClick={() => setMetricasExtraAbiertas((v) => !v)}
          >
            <Icono nombre="chevron-abajo" tamano={18} className={metricasExtraAbiertas ? 'rotate-180' : ''} />
            <span className="sr-only">Más métricas</span>
          </button>
        </div>
        {metricasExtraAbiertas ? (
          <div
            id="barra-metricas-extra"
            className="mt-2 grid grid-cols-1 gap-2 border-t border-[var(--lin)] pt-2 sm:hidden"
          >
            <Metrica etiqueta="Turno" valor={turnoTexto} secundario className="border-0 px-0" />
          </div>
        ) : null}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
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
}: {
  etiqueta: string;
  valor: string;
  destacado?: boolean;
  secundario?: boolean;
  className?: string;
}) {
  return (
    <div
      className={[
        'flex min-w-0 flex-col gap-0 border-l border-[var(--lin)] px-4 first:border-0 max-sm:border-0 max-sm:px-2',
        className,
      ].join(' ')}
    >
      <span className="etiqueta texto-secundario">{etiqueta}</span>
      <span
        className={[
          'cifras-md text-[17px]',
          destacado ? 'texto-acento' : '',
          secundario ? 'text-[var(--sec)]' : '',
        ].join(' ')}
      >
        {valor}
      </span>
    </div>
  );
}
