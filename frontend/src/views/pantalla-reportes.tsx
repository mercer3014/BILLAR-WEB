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
import { GraficoBarrasMetodos } from '@/components/reportes/grafico-barras-metodos';
import { MapaCalorMesas } from '@/components/reportes/mapa-calor-mesas';
import { TablaReporte } from '@/components/reportes/tabla-reporte';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { avisar } from '@/components/ui/dialogo';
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
        <p className="py-16 text-center text-[var(--sec)]">No tienes permiso para ver reportes.</p>
      </Marco>
    );
  }

  return (
    <Marco>
      <header className="flex flex-col gap-4 print:hidden" id="reportes-controles">
        <p className="text-sm text-[var(--sec)]">Indicadores, gráficos y tablas del periodo elegido.</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Rango de fechas">
          {PRESETS_RANGO_REPORTE.map((p) => (
            <Boton
              key={p}
              variante={preset === p ? 'primario' : 'secundario'}
              className="min-h-11"
              aria-pressed={preset === p}
              onClick={() => cambiarPreset(p)}
            >
              {ETIQUETA_PRESET[p]}
            </Boton>
          ))}
        </div>
        {preset === 'personalizado' && desde > hasta ? (
          <p className="text-sm text-[var(--ocupada)]" role="alert">
            La fecha «Desde» no puede ser posterior a «Hasta».
          </p>
        ) : null}
        {preset === 'personalizado' ? (
          <div className="flex flex-wrap items-end gap-3">
            <CampoFecha etiqueta="Desde" valor={desde} onChange={setDesde} />
            <CampoFecha etiqueta="Hasta" valor={hasta} onChange={setHasta} />
          </div>
        ) : (
          <p className="text-sm text-[var(--sec)]">
            {formatoDia(filtro.desde)}
            {filtro.desde !== filtro.hasta ? ` — ${formatoDia(filtro.hasta)}` : ''}
          </p>
        )}
        {puedeConsolidar ? (
          <label className="flex max-w-md flex-col gap-1 text-sm">
            <span className="text-[var(--sec)]">Sucursal</span>
            <select
              className="min-h-11 border border-[var(--linf)] bg-[var(--bg)] px-3"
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
          </label>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Boton variante="secundario" className="min-h-11" disabled={exportando} onClick={() => void exportar()}>
            Exportar CSV
          </Boton>
          <Boton variante="secundario" className="min-h-11" onClick={() => window.print()}>
            Imprimir
          </Boton>
        </div>
      </header>

      <div id="reportes-contenido" className="flex flex-col gap-8">
        {consulta.isLoading ? (
          <p className="py-12 text-center text-[var(--sec)]" aria-busy="true">
            Cargando reportes…
          </p>
        ) : consulta.error ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-[var(--sec)]">{consulta.error.message}</p>
            <Boton variante="primario" onClick={() => void consulta.refetch()}>
              Reintentar
            </Boton>
          </div>
        ) : consulta.data ? (
          <CuerpoReporte datos={consulta.data} />
        ) : null}
      </div>
    </Marco>
  );
}

function CuerpoReporte({ datos }: { datos: ReporteResumen }) {
  const vacioVentas = datos.ventas.totalBruto <= 0 && datos.ventas.cantidadCobros === 0;

  return (
    <>
      <section className="flex flex-col gap-3" aria-labelledby="tit-ventas">
        <h2 id="tit-ventas" className="text-lg font-semibold">
          Ventas
        </h2>
        {vacioVentas ? (
          <p className="text-sm text-[var(--sec)]">No hubo cobros confirmados ni pendientes en este rango.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tarjeta titulo="Total cobrado" valor={formatoBs(datos.ventas.totalConfirmado)} />
            <Tarjeta titulo="Pendiente de verificar" valor={formatoBs(datos.ventas.totalPendiente)} />
            <Tarjeta titulo="Tiempo" valor={formatoBs(datos.ventas.tiempoConsumo.tiempo)} />
            <Tarjeta titulo="Consumo" valor={formatoBs(datos.ventas.tiempoConsumo.consumo)} />
            <Tarjeta titulo="Descuentos" valor={formatoBs(datos.ventas.descuentos)} />
            <Tarjeta
              titulo="Cuentas anuladas"
              valor={`${datos.ventas.anulaciones.cantidad} · ${formatoBs(datos.ventas.anulaciones.monto)}`}
            />
            <Tarjeta titulo="Cobros" valor={String(datos.ventas.cantidadCobros)} />
            <Tarjeta titulo="Total bruto" valor={formatoBs(datos.ventas.totalBruto)} />
          </div>
        )}
        <GraficoBarrasMetodos ventas={datos.ventas.ventas} />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="tit-mesas">
        <h2 id="tit-mesas" className="text-lg font-semibold">
          Mesas
        </h2>
        <MapaCalorMesas heatmap={datos.mesas.heatmap} />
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
              titulo: 'Facturación',
              alinear: 'derecha',
              valor: (m) => formatoBs(m.facturacion),
              orden: (a, b) => a.facturacion - b.facturacion,
            },
          ]}
        />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="tit-prod">
        <h2 id="tit-prod" className="text-lg font-semibold">
          Productos
        </h2>
        <TablaReporte
          filas={datos.productos.masVendidos}
          vacio="No hubo ventas de productos en este rango."
          columnas={[
            { id: 'nom', titulo: 'Producto', valor: (p) => p.nombre, orden: (a, b) => a.nombre.localeCompare(b.nombre) },
            {
              id: 'cant',
              titulo: 'Cantidad',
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
        <p className="text-sm text-[var(--sec)]">
          Stock valorizado: {formatoBs(datos.productos.totalStockValorizado)}
        </p>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="tit-turnos">
        <h2 id="tit-turnos" className="text-lg font-semibold">
          Turnos
        </h2>
        <TablaReporte
          filas={datos.turnos.cierres}
          vacio="No hay cierres de turno en este rango."
          minAnchoTabla="38rem"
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
              titulo: 'Sangrías',
              alinear: 'derecha',
              valor: (t) => formatoBs(t.sangrias),
              orden: (a, b) => a.sangrias - b.sangrias,
            },
            { id: 'arq', titulo: 'Arqueo', valor: (t) => t.estadoArqueo ?? '—' },
          ]}
        />
      </section>
    </>
  );
}

function Tarjeta({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <article className="border border-[var(--lin)] bg-[var(--ele)] px-4 py-3">
      <p className="text-xs text-[var(--sec)]">{titulo}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{valor}</p>
    </article>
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
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-[var(--sec)]">{etiqueta}</span>
      <input
        type="date"
        className="min-h-11 border border-[var(--linf)] bg-[var(--bg)] px-3"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="reportes-pantalla flex min-w-0 flex-1 flex-col gap-6 px-4 py-4 lg:px-6 lg:py-[18px] print:px-0">
      {children}
    </div>
  );
}