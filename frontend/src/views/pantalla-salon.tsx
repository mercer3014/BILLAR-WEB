'use client';

import { useMemo, useState } from 'react';
import { Icono } from '@/components/ui/icono';
import { TarjetaCompacta } from '@/components/salon/tarjeta-compacta';
import { TarjetaMesa } from '@/components/salon/tarjeta-mesa';
import { useRelojGrilla } from '@/hooks/use-reloj-grilla';
import {
  conteosPorEstado,
  conteosPorTipo,
  esMesaCompacta,
  esMesaGrilla,
  iconoPorTipo,
  mesasEjemplo,
  zonasEjemplo,
  type TipoMesaFiltro,
} from '@/mocks/salon.mock';

export function PantallaSalon() {
  const { ahora, montajeMs } = useRelojGrilla();
  const [tipoFiltro, setTipoFiltro] = useState<TipoMesaFiltro>('todas');
  const [zonaFiltro, setZonaFiltro] = useState<(typeof zonasEjemplo)[number]>('todas');

  const conteosTipo = useMemo(() => conteosPorTipo(mesasEjemplo), []);
  const conteosEstado = useMemo(() => conteosPorEstado(mesasEjemplo), []);

  const mesasGrillaFiltradas = useMemo(() => {
    return mesasEjemplo.filter((m) => {
      if (!esMesaGrilla(m)) return false;
      const tipoOk = tipoFiltro === 'todas' || m.tipo === tipoFiltro;
      const zonaOk = zonaFiltro === 'todas' || m.zona === zonaFiltro;
      return tipoOk && zonaOk;
    });
  }, [tipoFiltro, zonaFiltro]);

  const mesasCompactasFiltradas = useMemo(() => {
    return mesasEjemplo.filter((m) => {
      if (!esMesaCompacta(m)) return false;
      const tipoOk = tipoFiltro === 'todas' || m.tipo === tipoFiltro;
      const zonaOk = zonaFiltro === 'todas' || m.zona === zonaFiltro;
      return tipoOk && zonaOk;
    });
  }, [tipoFiltro, zonaFiltro]);

  const mostrarGrilla =
    tipoFiltro === 'todas' || tipoFiltro === 'pool' || tipoFiltro === 'cartas';
  const mostrarCompactas =
    tipoFiltro === 'todas' || tipoFiltro === 'salas' || tipoFiltro === 'consumo';

  const filtrosTipo: { id: TipoMesaFiltro; etiqueta: string; icono?: typeof iconoPorTipo.pool }[] = [
    { id: 'todas', etiqueta: 'Todas' },
    { id: 'pool', etiqueta: 'Pool', icono: 'pool' },
    { id: 'cartas', etiqueta: 'Cartas', icono: 'cartas' },
    { id: 'salas', etiqueta: 'Salas', icono: 'salas' },
    { id: 'consumo', etiqueta: 'Consumo', icono: 'consumo' },
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-x-clip px-4 py-4 lg:px-6 lg:py-[18px]">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:gap-3">
        <div
          className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]"
          role="region"
          aria-label="Filtros por tipo"
        >
          <div className="flex w-max min-w-full flex-nowrap border border-[var(--linf)] bg-[var(--sup)] sm:w-auto sm:min-w-0 sm:flex-wrap" role="group" aria-label="Filtrar por tipo">
          {filtrosTipo.map((f) => {
            const activo = tipoFiltro === f.id;
            const count = conteosTipo[f.id];
            return (
              <button
                key={f.id}
                type="button"
                className={[
                  'flex min-h-[44px] items-center gap-2 border-l border-[var(--linf)] px-2.5 text-sm font-semibold first:border-l-0',
                  activo ? 'bg-[var(--txt)] text-[var(--bg)]' : '',
                ].join(' ')}
                onClick={() => setTipoFiltro(f.id)}
                aria-pressed={activo}
              >
                {f.icono ? (
                  <Icono nombre={f.icono} tamano={18} className={activo ? 'text-[var(--bg)]' : undefined} />
                ) : null}
                {f.etiqueta}
                <span className={`cifras-sm ${activo ? 'text-[var(--bg)]' : 'text-[var(--sec)]'}`}>{count}</span>
              </button>
            );
          })}
          </div>
        </div>

        <button
          type="button"
          className="flex min-h-[44px] items-center gap-2 border border-[var(--linf)] px-3 text-sm font-semibold"
          aria-label={`Zona: ${zonaFiltro === 'todas' ? 'todas' : zonaFiltro}`}
          onClick={() => {
            const idx = zonasEjemplo.indexOf(zonaFiltro);
            const siguiente = zonasEjemplo[(idx + 1) % zonasEjemplo.length] ?? 'todas';
            setZonaFiltro(siguiente);
          }}
        >
          Zona: {zonaFiltro === 'todas' ? 'todas' : zonaFiltro}
          <Icono nombre="chevron-abajo" tamano={16} />
        </button>

        <div className="flex flex-1 flex-wrap items-center gap-2 pl-0 text-xs lg:pl-1">
          <Leyenda color="var(--libre)" cantidad={conteosEstado.libre} texto="libres" />
          <Leyenda color="var(--ocupada)" cantidad={conteosEstado.ocupada} texto="ocupadas" />
          <Leyenda color="var(--excedida)" cantidad={conteosEstado.excedida} texto="exced." />
          <Leyenda color="var(--pausada)" cantidad={conteosEstado.pausada} texto="pausada" />
          <Leyenda color="var(--reservada)" cantidad={conteosEstado.reservada} texto="reserv." />
        </div>

        <div className="flex h-11 w-full items-center gap-2 border border-[var(--linf)] bg-[var(--bg)] px-3 sm:w-[150px]">
          <Icono nombre="buscar" tamano={18} className="text-[var(--sec)]" />
          <span className="flex-1 text-[var(--sec)]">Buscar</span>
          <kbd className="cifras-sm border border-[var(--linf)] px-1.5 py-0 text-[var(--sec)]">/</kbd>
        </div>
      </div>

      {mostrarGrilla ? (
        <div className="salon-grilla grid min-h-0 min-w-0 flex-1 gap-4 min-[1920px]:gap-5">
          {mesasGrillaFiltradas.map((mesa, i) => (
            <div key={mesa.id} className="min-w-0">
              <TarjetaMesa
                mesa={mesa}
                ahora={ahora}
                montajeMs={montajeMs}
                destacada={i === 0 && mesa.id === '1'}
              />
            </div>
          ))}
        </div>
      ) : null}

      {mostrarCompactas && mesasCompactasFiltradas.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="etiqueta shrink-0 text-[var(--sec)]">Salas y mesas de consumo</span>
            <div className="h-px min-w-0 flex-1 bg-[var(--lin)]" aria-hidden />
            <span className="hidden text-sm text-[var(--sec)] sm:inline">Arrastra para reordenar</span>
          </div>
          <div
            className="flex min-w-0 flex-col gap-3 sm:flex-row sm:gap-4"
            role="list"
            aria-label="Salas y mesas de consumo"
          >
            {mesasCompactasFiltradas.map((mesa) => (
              <div key={mesa.id} className="min-w-0 flex-1" role="listitem">
                <TarjetaCompacta mesa={mesa} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Leyenda({ color, cantidad, texto }: { color: string; cantidad: number; texto: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <i className="inline-block h-2.5 w-2.5 not-italic" style={{ background: color }} aria-hidden />
      <b className="cifras-sm">{cantidad}</b>
      <span className="text-[var(--sec)]">{texto}</span>
    </span>
  );
}