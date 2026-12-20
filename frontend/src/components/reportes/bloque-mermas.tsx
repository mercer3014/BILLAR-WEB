'use client';

import { ETIQUETA_CLASE_MERMA, type FiltroReportes, type ReporteMermas } from '@taco/shared';
import { ICONO_CLASE_MERMA } from '@/components/mermas/clases-merma';
import { formatoStock } from '@/components/productos/apoyo';
import { BotonExportarExcel } from '@/components/productos/boton-exportar-excel';
import { TablaReporte } from '@/components/reportes/tabla-reporte';
import { Icono } from '@/components/ui/icono';
import { descargarMermasExcel } from '@/services/exportar.service';
import { formatoBs } from '@/utils/formato';

type Props = {
  mermas: ReporteMermas;
  filtro: FiltroReportes;
};

/** Bloque de Mermas en Reportes: total valorizado, desglose por clase, top 5 productos y Excel. */
export function BloqueMermas({ mermas, filtro }: Props) {
  const maxClase = Math.max(1, ...mermas.porClase.map((c) => c.costoTotal));

  return (
    <section
      className="flex min-w-0 flex-col gap-2.5 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3"
      aria-labelledby="tit-mermas"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="tit-mermas" className="etiqueta text-[var(--sec)]">
            Mermas
          </h2>
          <p className="text-xs text-[var(--sec)]">
            Total costo:{' '}
            <span
              className="cifras-sm font-semibold text-[var(--txt)]"
              style={mermas.totalCosto > 0 ? { color: 'var(--ocupada)' } : undefined}
            >
              {formatoBs(mermas.totalCosto)}
            </span>
            {mermas.totalRegistros > 0
              ? ` · ${mermas.totalRegistros} ${mermas.totalRegistros === 1 ? 'registro' : 'registros'} · ${formatoStock(mermas.totalUnidades)} u`
              : ''}
          </p>
        </div>

        <div className="print:hidden">
          <BotonExportarExcel
            etiqueta="Exportar mermas a Excel"
            onExportar={() =>
              descargarMermasExcel({
                desde: filtro.desde,
                hasta: filtro.hasta,
                sucursalId: filtro.sucursalId,
              })
            }
          />
        </div>
      </div>

      {mermas.totalRegistros === 0 ? (
        <p className="text-sm text-[var(--sec)]">No se registraron mermas en este rango.</p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--bg)] p-3 lg:col-span-5">
            <h3 className="etiqueta text-[var(--sec)]">Por clase</h3>
            <ul className="flex flex-col gap-2">
              {mermas.porClase.map((c) => {
                const pctAncho = c.costoTotal > 0 ? Math.max(4, Math.round((c.costoTotal / maxClase) * 100)) : 0;
                return (
                  <li key={c.clase} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 text-[var(--txt)]">
                        <Icono nombre={ICONO_CLASE_MERMA[c.clase]} tamano={14} className="text-[var(--sec)]" />
                        <span className="min-w-0 truncate font-semibold">{ETIQUETA_CLASE_MERMA[c.clase]}</span>
                        <span className="shrink-0 text-[var(--sec)]">({formatoStock(c.unidades)} u)</span>
                      </span>
                      <span className="cifras-sm shrink-0 tabular-nums">{formatoBs(c.costoTotal)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ele)]" aria-hidden>
                      {pctAncho > 0 ? (
                        <div className="h-full rounded-full bg-[var(--ocupada)]" style={{ width: `${pctAncho}%` }} />
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex min-w-0 flex-col gap-2 lg:col-span-7">
            <h3 className="etiqueta text-[var(--sec)]">Top 5 productos</h3>
            <TablaReporte
              filas={mermas.topProductos}
              vacio="Sin productos con merma en este rango."
              columnas={[
                {
                  id: 'prod',
                  titulo: 'Producto',
                  valor: (p) => p.nombre,
                  orden: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
                },
                {
                  id: 'cant',
                  titulo: 'Cant.',
                  alinear: 'derecha',
                  valor: (p) => formatoStock(p.cantidad),
                  orden: (a, b) => a.cantidad - b.cantidad,
                },
                {
                  id: 'costo',
                  titulo: 'Costo',
                  alinear: 'derecha',
                  valor: (p) => formatoBs(p.costoTotal),
                  orden: (a, b) => a.costoTotal - b.costoTotal,
                },
              ]}
            />
          </div>
        </div>
      )}
    </section>
  );
}
