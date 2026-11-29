'use client';

import { useEffect, useState } from 'react';
import { Icono } from '@/components/ui/icono';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { formatoBs } from '@/utils/formato';

type PropsBarraSuperior = {
  titulo: string;
};

const metricas = {
  porCobrar: 647,
  enCaja: 1393,
  mesasEnUso: 8,
  mesasTotal: 14,
  turno: 'Caja 099 · 18:02',
};

export function BarraSuperior({ titulo }: PropsBarraSuperior) {
  const [hora, setHora] = useState('');
  const [metricasExtraAbiertas, setMetricasExtraAbiertas] = useState(false);

  useEffect(() => {
    const actualizar = () => {
      const ahora = new Date();
      setHora(
        ahora.toLocaleTimeString('es-BO', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      );
    };
    actualizar();
    const id = setInterval(actualizar, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="relative z-[2] flex min-h-[64px] shrink-0 flex-wrap items-center gap-2 border-b border-[var(--lin)] bg-[var(--bg)] px-4 py-2 lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <h1 className="titulo-lg">{titulo}</h1>
        <button
          type="button"
          className="flex min-h-[44px] items-center gap-2 border border-[var(--linf)] px-2.5 text-sm font-semibold"
          aria-haspopup="listbox"
          aria-label="Sucursal actual: Sucursal Centro"
        >
          <Icono nombre="tienda" tamano={18} />
          <span>Sucursal Centro</span>
          <Icono nombre="chevron-abajo" tamano={16} className="text-[var(--sec)]" />
        </button>
      </div>

      <div className="order-3 flex w-full min-w-0 flex-col gap-0 border-t border-[var(--lin)] pt-2 sm:border-0 sm:pt-0 lg:order-none lg:w-auto">
        <div className="flex w-full min-w-0 flex-wrap items-stretch gap-0 max-sm:gap-2 sm:flex-nowrap lg:border-0">
          <Metrica etiqueta="Por cobrar" valor={formatoBs(metricas.porCobrar)} destacado className="max-sm:flex-1" />
          <Metrica
            etiqueta="Mesas"
            valor={`${metricas.mesasEnUso} de ${metricas.mesasTotal} en uso`}
            className="max-sm:flex-1"
          />
          <Metrica
            etiqueta="En caja"
            valor={formatoBs(metricas.enCaja)}
            className="max-sm:hidden sm:flex"
          />
          <Metrica etiqueta="Turno" valor={metricas.turno} secundario className="max-sm:hidden sm:flex" />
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
            className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--lin)] pt-2 sm:hidden"
          >
            <Metrica etiqueta="En caja" valor={formatoBs(metricas.enCaja)} className="border-0 px-0" />
            <Metrica etiqueta="Turno" valor={metricas.turno} secundario className="border-0 px-0" />
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <InterruptorTema />
        <time className="cifras-md hidden pl-2 sm:block" dateTime={hora}>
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