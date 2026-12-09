'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  fechaOperativa,
  PRESETS_RANGO_REPORTE,
  rangoDesdePreset,
  tienePermiso,
  type FiltroReportes,
  type PresetRangoReporte,
  type ReporteResumen,
} from '@taco/shared';
import { BloqueMermas } from '@/components/reportes/bloque-mermas';
import { GraficoBarrasMetodos } from '@/components/reportes/grafico-barras-metodos';
import { MapaCalorMesas } from '@/components/reportes/mapa-calor-mesas';
import { TablaReporte } from '@/components/reportes/tabla-reporte';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { avisar } from '@/components/ui/dialogo';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { useResumenReportes } from '@/hooks/use-reportes';
import { descargarCsvReportes } from '@/services/reportes.service';
import { formatoBs, formatoDuracion } from '@/utils/formato';
import { formatoDia } from '@/utils/caja-vista';

const CORTE_JORNADA = 6 * 60;

const ETIQUETA_PRESET: Record<PresetRangoReporte, string> = {
  hoy: 'Hoy',
  ayer: 'Ayer',
  '7dias': '7 días',
  mes: 'Mes',
  personalizado: 'Personalizado',
};


const ESTADO_ARQUEO: Record<string, string> = { CUADRA: 'Cuadra', FALTANTE: 'Faltante', SOBRANTE: 'Sobrante' };

export function PantallaReportes() {
  const { usuario } = useSesion();
  const puedeVer =
    usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'reportes.ver');
  const puedeConsolidar =
    usuario.usuario.esPropietario || usuario.permisos['reportes.ver']?.toUpperCase() === 'TODAS';
  const zona = usuario.sucursal?.zonaHoraria ?? 'America/La_Paz';

  const hoyOperativo = useMemo(
    () => fechaOperativa(new Date(), zona, CORTE_JORNADA),
    [zona],
  );

  const [preset, setPreset] = useState<PresetRangoReporte>('hoy');
  const [desde, setDesde] = useState(hoyOperativo);
  const [hasta, setHasta] = useState(hoyOperativo);
  const [sucursalId, setSucursalId] = useState<string | 'todas' | undefined>(
    puedeConsolidar ? 'todas' : undefined,
  );
  const [exportando, setExportando] = useState(false);

  const filtro: FiltroReportes = useMemo(() => {
    const rango =
      preset === 'personalizado'
        ? { desde, hasta }
        : rangoDesdePreset(preset, hoyOperativo);
    return {
      desde: rango.desde,
      hasta: rango.hasta,
      ...(sucursalId && sucursalId !== 'todas' ? { sucursalId } : puedeConsolidar ? { sucursalId: 'todas' as const } : {}),
    };
  }, [preset, desde, hasta, hoyOperativo, sucursalId, puedeConsolidar]);

  const rangoValido = preset !== 'personalizado' || desde <= hasta;
  const consulta = useResumenReportes(filtro, puedeVer && rangoValido);

  const cambiarPreset = useCallback(
    (p: PresetRangoReporte) => {
      setPreset(p);
      if (p !== 'personalizado') {
        const r = rangoDesdePreset(p, hoyOperativo);
        setDesde(r.desde);
        setHasta(r.hasta);
      }
    },
    [hoyOperativo],
  );

  const exportar = async () => {
    setExportando(true);
    try {
      await descargarCsvReportes({ ...filtro, seccion: 'completo' });
    } catch {
      await avisar({ titulo: 'Exportación', mensaje: 'No se pudo generar el CSV. Intenta de nuevo.' });
    } finally {
      setExportando(false);
    }
  };

  if (!puedeVer) {
    return (
      <Marco>
        <p className="py-12 text-center text-[var(--sec)]">No tienes permiso para ver reportes.</p>
      </Marco>
    );
  }

  return (
    <Marco>
      <header className="flex min-w-0 flex-col gap-2 print:hidden" id="reportes-controles">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2.5">
            <FilaDesplazable etiqueta="Rango de fechas">
              <div
                className="inline-flex flex-nowrap overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)]"
                role="group"
                aria-label="Rango de fechas"
              >
                {PRESETS_RANGO_REPORTE.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={preset === p}
                    onClick={() => cambiarPreset(p)}
                    className={[
                      'min-h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--linf)] px-3 text-sm font-semibold first:border-l-0',
                      preset === p ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                    ].join(' ')}
                  >
                    {ETIQUETA_PRESET[p]}
                  </button>
                ))}
              </div>
            </FilaDesplazable>
            {preset === 'personalizado' ? (
              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                <CampoFecha etiqueta="Desde" valor={desde} onChange={setDesde} />
                <span className="text-xs text-[var(--sec)]" aria-hidden>
                  —
                </span>
                <CampoFecha etiqueta="Hasta" valor={hasta} onChange={setHasta} />
              </div>
            ) : (
              <p className="text-xs text-[var(--sec)]">
                {formatoDia(filtro.desde)}
                {filtro.desde !== filtro.hasta ? ` — ${formatoDia(filtro.hasta)}` : ''}
              </p>
            )}
          </div>

          <FilaDesplazable etiqueta="Sucursal y exportación">
            <div className="flex flex-nowrap items-center gap-1.5" role="group" aria-label="Sucursal y exportación">
              {puedeConsolidar ? (
                <select
                  aria-label="Sucursal"
                  className="min-h-[var(--control-h)] shrink-0 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]"
                  value={sucursalId ?? 'todas'}
                  onChange={(e) => setSucursalId(e.target.value as 'todas' | string)}
                >
                  <option value="todas">Todas las sucursales</option>
                  {usuario.sucursalesDisponibles.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              ) : null}
              <Boton
                variante="secundario"
                className="shrink-0 whitespace-nowrap !px-3"
                disabled={exportando}
                onClick={() => void exportar()}
              >
                Exportar CSV
              </Boton>
              <Boton variante="secundario" className="shrink-0 whitespace-nowrap !px-3" onClick={() => window.print()}>
                Imprimir
              </Boton>
            </div>
          </FilaDesplazable>
        </div>
        {preset === 'personalizado' && desde > hasta ? (
          <p className="text-xs text-[var(--ocupada)]" role="alert">
            La fecha «Desde» no puede ser posterior a «Hasta».
          </p>
        ) : null}
      </header>

      <div id="reportes-contenido" className="flex flex-col gap-3">
        {consulta.isLoading ? (
          <p className="py-10 text-center text-sm text-[var(--sec)]" aria-busy="true">
            Cargando reportes…
          </p>
        ) : consulta.error ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-[var(--sec)]">{consulta.error.message}</p>
            <Boton variante="primario" onClick={() => void consulta.refetch()}>
              Reintentar
            </Boton>
          </div>
        ) : consulta.data ? (
          <CuerpoReporte datos={consulta.data} filtro={filtro} />
        ) : null}
      </div>
    </Marco>
  );
}

function CuerpoReporte({ datos, filtro }: { datos: ReporteResumen; filtro: FiltroReportes }) {
  const vacioVentas = datos.ventas.totalBruto <= 0 && datos.ventas.cantidadCobros === 0;

  return (
    <>
      {/* Indicadores principales en grilla compacta */}
      <section aria-labelledby="tit-ventas">
        <h2 id="tit-ventas" className="sr-only">
          Ventas
        </h2>
        {vacioVentas ? (
          <p className="rounded-md border border-[var(--lin)] bg-[var(--sup)] px-3 py-2.5 text-sm text-[var(--sec)]">
            No hubo cobros confirmados ni pendientes en este rango.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--lin)] sm:grid-cols-4 [&>*]:min-w-0">
            <Tarjeta titulo="Total cobrado" valor={formatoBs(datos.ventas.totalConfirmado)} />
            <Tarjeta titulo="Tiempo" valor={formatoBs(datos.ventas.tiempoConsumo.tiempo)} />
            <Tarjeta titulo="Consumo" valor={formatoBs(datos.ventas.tiempoConsumo.consumo)} />
            <Tarjeta titulo="Total bruto" valor={formatoBs(datos.ventas.totalBruto)} />
            <Tarjeta titulo="Cobros" valor={String(datos.ventas.cantidadCobros)} />
            <Tarjeta
              titulo="Pendiente"
              valor={formatoBs(datos.ventas.totalPendiente)}
              acento={datos.ventas.totalPendiente > 0 ? 'var(--excedida)' : undefined}
            />
            <Tarjeta titulo="Descuentos" valor={formatoBs(datos.ventas.descuentos)} />
            <Tarjeta
              titulo="Anuladas"
              valor={`${datos.ventas.anulaciones.cantidad} · ${formatoBs(datos.ventas.anulaciones.monto)}`}
            />
          </dl>
        )}
      </section>

      {/* Gráficos lado a lado */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <section
          className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3 lg:col-span-5"
          aria-labelledby="tit-metodos"
        >
          <h2 id="tit-metodos" className="etiqueta text-[var(--sec)]">
            Ventas por método
          </h2>
          <GraficoBarrasMetodos ventas={datos.ventas.ventas} />
        </section>

        <section
          className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3 lg:col-span-7"
          aria-labelledby="tit-ocupacion"
        >
          <h2 id="tit-ocupacion" className="etiqueta text-[var(--sec)]">
            Ocupación por hora y día
          </h2>
          <MapaCalorMesas heatmap={datos.mesas.heatmap} />
        </section>
      </div>

      {/* Tablas de Mesas y Productos lado a lado */}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <section
          className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3"
          aria-labelledby="tit-mesas"
        >
          <h2 id="tit-mesas" className="etiqueta text-[var(--sec)]">
            Por mesa
          </h2>
          <TablaReporte
            filas={datos.mesas.porMesa}
            vacio="No se registró uso de mesas en este rango."
            columnas={[
              { id: 'mesa', titulo: 'Mesa', valor: (m) => m.nombre, orden: (a, b) => a.nombre.localeCompare(b.nombre) },
              { id: 'tipo', titulo: 'Tipo', valor: (m) => m.tipo },
              {
                id: 'min',
                titulo: 'Tiempo',
                alinear: 'derecha',
                valor: (m) => formatoDuracion(m.minutosJugados),
                orden: (a, b) => a.minutosJugados - b.minutosJugados,
              },
              {
                id: 'fac',
                titulo: 'Cobro por tiempo',
                alinear: 'derecha',
                valor: (m) => formatoBs(m.facturacion),
                orden: (a, b) => a.facturacion - b.facturacion,
              },
            ]}
          />
        </section>

        <section
          className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3"
          aria-labelledby="tit-prod"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="tit-prod" className="etiqueta text-[var(--sec)]">
              Por producto
            </h2>
            <p className="text-xs text-[var(--sec)]">
              Stock valorizado: <span className="cifras-sm text-[var(--txt)]">{formatoBs(datos.productos.totalStockValorizado)}</span>
            </p>
          </div>
          <TablaReporte
            filas={datos.productos.masVendidos}
            vacio="No hubo ventas de productos en este rango."
            columnas={[
              { id: 'nom', titulo: 'Producto', valor: (p) => p.nombre, orden: (a, b) => a.nombre.localeCompare(b.nombre) },
              {
                id: 'cant',
                titulo: 'Cant.',
                alinear: 'derecha',
                valor: (p) => p.cantidad.toFixed(0),
                orden: (a, b) => a.cantidad - b.cantidad,
              },
              {
                id: 'venta',
                titulo: 'Venta',
                alinear: 'derecha',
                valor: (p) => formatoBs(p.venta),
                orden: (a, b) => a.venta - b.venta,
              },
              {
                id: 'margen',
                titulo: 'Margen',
                alinear: 'derecha',
                valor: (p) => formatoBs(p.margen),
                orden: (a, b) => a.margen - b.margen,
              },
            ]}
          />
        </section>
      </div>

      {/* Cierres de turno */}
      <section
        className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3"
        aria-labelledby="tit-turnos"
      >
        <h2 id="tit-turnos" className="etiqueta text-[var(--sec)]">
          Turnos cerrados
        </h2>
        <TablaReporte
          filas={datos.turnos.cierres}
          vacio="No hay cierres de turno en este rango."
          minAnchoTabla="34rem"
          columnas={[
            {
              id: 'num',
              titulo: 'N.º',
              valor: (t) => String(t.numero),
              orden: (a, b) => a.numero - b.numero,
            },
            { id: 'cajero', titulo: 'Cajero', valor: (t) => t.cajero },
            { id: 'dia', titulo: 'Jornada', valor: (t) => formatoDia(t.fechaOperativa) },
            {
              id: 'dif',
              titulo: 'Diferencia',
              alinear: 'derecha',
              valor: (t) => (t.diferencia == null ? '—' : formatoBs(t.diferencia)),
              orden: (a, b) => (a.diferencia ?? 0) - (b.diferencia ?? 0),
            },
            {
              id: 'san',
              titulo: 'A caja fuerte',
              alinear: 'derecha',
              valor: (t) => formatoBs(t.sangrias),
              orden: (a, b) => a.sangrias - b.sangrias,
            },
            { id: 'arq', titulo: 'Arqueo', valor: (t) => ESTADO_ARQUEO[t.estadoArqueo ?? ''] ?? t.estadoArqueo ?? '—' },
          ]}
        />
      </section>

      {/* Mermas del rango */}
      <BloqueMermas mermas={datos.mermas} filtro={filtro} />
    </>
  );
}

function Tarjeta({ titulo, valor, acento }: { titulo: string; valor: string; acento?: string }) {
  return (
    <div className="min-w-0 bg-[var(--sup)] px-3 py-2">
      <dt className="etiqueta text-[var(--sec)]">{titulo}</dt>
      <dd
        className="cifras-lg mt-0.5 break-words tabular-nums"
        style={acento ? { color: acento } : undefined}
      >
        {valor}
      </dd>
    </div>
  );
}

function CampoFecha({
  etiqueta,
  valor,
  onChange,
}: {
  etiqueta: string;
  valor: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      type="date"
      aria-label={etiqueta}
      className="min-h-[var(--control-h)] w-[min(100%,11rem)] max-w-full min-w-0 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]"
      value={valor}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="reportes-pantalla flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4 print:px-0">
      {children}
    </div>
  );
}