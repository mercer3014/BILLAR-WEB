'use client';

import { useState, type ReactNode } from 'react';
import type { ClaseMovimientoCaja, MovimientoCajaDetalle, ResumenTurnoCaja } from '@taco/shared';
import { ACCION_MOVIMIENTO, ACCION_RESUMEN } from '@/components/caja/textos-caja';
import { Boton } from '@/components/ui/boton';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { Icono, type NombreIcono } from '@/components/ui/icono';
import { formatoConSigno, formatoDia } from '@/utils/caja-vista';
import { formatoFechaHoraCorta, formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';
import { usePanelPorCobrar } from '@/components/layout/panel-por-cobrar';

type FiltroMovimiento = 'TODOS' | 'INGRESO' | 'EGRESO' | 'SANGRIA';

type Props = {
  turno: ResumenTurnoCaja;
  puedeMover: boolean;
  puedeVerReporte: boolean;
  /** Su propio turno, o permiso para aprobar diferencias */
  puedeCerrar: boolean;
  cargandoReporte: boolean;
  /** La lista de pagos por verificar se muestra en otra parte de la pantalla */
  ocultarPendientes?: boolean;
  onMovimiento: (clase: ClaseMovimientoCaja) => void;
  onReporteX: () => void;
  onCerrar: () => void;
};

/** Orden de las acciones secundarias: lo más frecuente primero. */
const CLASES_ACCION: ClaseMovimientoCaja[] = ['EGRESO', 'SANGRIA', 'INGRESO'];

export function ResumenTurno({
  turno,
  puedeMover,
  puedeVerReporte,
  puedeCerrar,
  cargandoReporte,
  ocultarPendientes,
  onMovimiento,
  onReporteX,
  onCerrar,
}: Props) {
  const porVerificar = turno.pendientes.reduce((suma, p) => suma + Math.round(p.monto * 100), 0) / 100;
  const { esperado } = turno;
  const panelPorCobrar = usePanelPorCobrar();
  const [filtroMov, setFiltroMov] = useState<FiltroMovimiento>('TODOS');

  const movimientosOrdenados = [...turno.movimientos].reverse();
  const movimientosVisibles =
    filtroMov === 'TODOS' ? movimientosOrdenados : movimientosOrdenados.filter((m) => m.clase === filtroMov);
  const hayAcciones = puedeMover || puedeVerReporte;

  return (
    <div className="mx-auto flex w-full max-w-[88rem] flex-col gap-3">
      {/* Acción principal: cerrar la caja. Va sola y grande para que no se confunda con lo demás. */}
      <header className="flex flex-col gap-3 rounded-md border border-[var(--linf)] bg-[var(--sup)] p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="etiqueta texto-secundario">Caja abierta</p>
          <h2 className="titulo-md">
            Turno N.º {turno.numero} · {turno.caja.nombre}
          </h2>
          <p className="text-xs text-[var(--sec)]">
            {turno.cajero.nombre} · abierto {formatoFechaHoraCorta(turno.abiertoEn)} · jornada{' '}
            {formatoDia(turno.fechaOperativa)}
          </p>
        </div>
        {puedeCerrar ? (
          <div className="flex flex-col items-stretch gap-1 sm:items-end">
            <Boton variante="primario" altoExtra className="!px-6" onClick={onCerrar}>
              <Icono nombre="caja" tamano={20} />
              Cerrar caja
            </Boton>
            <span className="text-xs text-[var(--sec)] sm:text-right">Cuentas el efectivo y terminas el turno.</span>
          </div>
        ) : null}
      </header>

      {hayAcciones ? (
        <section aria-labelledby="titulo-otras-acciones" className="flex flex-col gap-1.5">
          <h3 id="titulo-otras-acciones" className="etiqueta texto-secundario">
            Durante el turno
          </h3>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
            {puedeMover
              ? CLASES_ACCION.map((clase) => {
                  const a = ACCION_MOVIMIENTO[clase];
                  return (
                    <AccionSecundaria
                      key={clase}
                      icono={a.icono}
                      titulo={a.titulo}
                      ayuda={a.ayuda}
                      onClick={() => onMovimiento(clase)}
                    />
                  );
                })
              : null}
            {puedeVerReporte ? (
              <AccionSecundaria
                icono={ACCION_RESUMEN.icono}
                titulo={ACCION_RESUMEN.titulo}
                ayuda={ACCION_RESUMEN.ayuda}
                onClick={onReporteX}
                cargando={cargandoReporte}
              />
            ) : null}
          </div>
        </section>
      ) : null}

      {!puedeCerrar ? (
        <p className="text-xs text-[var(--sec)]">
          Este turno es de {turno.cajero.nombre}: lo cierra esa persona o un encargado.
        </p>
      ) : null}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--lin)] lg:grid-cols-4">
        <Cifra titulo="Fondo inicial" valor={formatoBs(turno.fondoInicial)} />
        <Cifra titulo="Cobros del turno" valor={String(turno.cantidadCobros)} />
        <Cifra
          titulo="Por verificar"
          valor={formatoBs(porVerificar)}
          nota={`${turno.pendientes.length} sin confirmar, no es efectivo`}
          acento={porVerificar > 0 ? 'var(--excedida)' : undefined}
        />
        {esperado ? (
          <Cifra titulo="Efectivo esperado" valor={formatoBs(esperado.efectivo.esperado)} />
        ) : (
          <Cifra titulo="Efectivo esperado" valor="Oculto" nota="El arqueo se cuenta a ciegas" />
        )}
      </dl>

      {turno.cuentasAbiertas.length > 0 ? (
        <p className="rounded-md border border-[var(--excedida)] bg-[var(--sup)] px-3 py-2 text-xs">
          <b>
            {turno.cuentasAbiertas.length === 1
              ? 'Hay 1 cuenta abierta'
              : `Hay ${turno.cuentasAbiertas.length} cuentas abiertas`}
            .
          </b>{' '}
          Cóbralas antes de cerrar la caja:{' '}
          {turno.cuentasAbiertas.map((c, i) => (
            <span key={c.id}>
              {i > 0 ? ', ' : ''}
              <button
                type="button"
                className="font-semibold underline-offset-2 hover:underline"
                onClick={() => panelPorCobrar.abrir(c.id)}
              >
                {c.mesa ? `${c.mesa} (N.º ${c.numero})` : `cuenta N.º ${c.numero}`}
              </button>
            </span>
          ))}
          .
        </p>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <Seccion
            titulo={`Movimientos (${turno.movimientos.length})`}
            derecha={
              turno.movimientos.length > 0 ? (
                <FilaDesplazable etiqueta="Filtrar movimientos" fondo="superficie">
                  <div
                    className="inline-flex flex-nowrap overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--bg)]"
                    role="group"
                    aria-label="Filtrar movimientos"
                  >
                    {(
                      [
                        ['TODOS', 'Todos'],
                        ['EGRESO', ACCION_MOVIMIENTO.EGRESO.plural],
                        ['SANGRIA', ACCION_MOVIMIENTO.SANGRIA.plural],
                        ['INGRESO', ACCION_MOVIMIENTO.INGRESO.plural],
                      ] as const
                    ).map(([valor, texto]) => (
                      <button
                        key={valor}
                        type="button"
                        aria-pressed={filtroMov === valor}
                        onClick={() => setFiltroMov(valor)}
                        className={[
                          'min-h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--linf)] px-2.5 text-xs font-semibold first:border-l-0',
                          filtroMov === valor ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--sec)]',
                        ].join(' ')}
                      >
                        {texto}
                      </button>
                    ))}
                  </div>
                </FilaDesplazable>
              ) : null
            }
          >
            {movimientosVisibles.length === 0 ? (
              <p className="px-3 py-3 text-sm text-[var(--sec)]">
                {turno.movimientos.length === 0
                  ? 'Todavía no hay gastos, retiros a la caja fuerte ni efectivo agregado.'
                  : 'Sin movimientos en esta categoría.'}
              </p>
            ) : (
              <ul className="divide-y divide-[var(--lin)]">
                {movimientosVisibles.map((m) => (
                  <FilaMovimiento key={m.id} movimiento={m} />
                ))}
              </ul>
            )}
          </Seccion>
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:col-span-5">
          {turno.pendientes.length > 0 && !ocultarPendientes ? (
            <Seccion titulo="Por verificar (QR, tarjeta, transferencia)">
              <ul className="divide-y divide-[var(--lin)]">
                {turno.pendientes.map((p) => (
                  <li key={p.id} className="flex min-h-[var(--control-h)] items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0 text-sm">
                      <b>{p.metodo}</b> · {p.mesa ?? 'Mostrador'} · N.º {p.cuentaNumero}
                      <span className="block break-words text-xs text-[var(--sec)]">
                        {formatoHora(p.fecha)}
                        {p.referencia ? ` · Ref. ${p.referencia}` : ''}
                      </span>
                    </span>
                    <span className="cifras-md shrink-0 tabular-nums">{formatoBs(p.monto)}</span>
                  </li>
                ))}
              </ul>
            </Seccion>
          ) : null}

          {esperado ? (
            <>
              <Seccion titulo="Cómo se forma el esperado">
                <dl className="divide-y divide-[var(--lin)] px-3 text-sm">
                  <Renglon titulo="Fondo inicial" valor={formatoBs(esperado.efectivo.fondoInicial)} />
                  <Renglon titulo="Cobros en efectivo" valor={`+ ${formatoBs(esperado.efectivo.cobros)}`} />
                  <Renglon
                    titulo="Efectivo agregado"
                    valor={`+ ${formatoBs(esperado.efectivo.ingresos)}`}
                    color={esperado.efectivo.ingresos > 0 ? 'var(--libre)' : undefined}
                  />
                  <Renglon
                    titulo="Gastos y pagos"
                    valor={`− ${formatoBs(esperado.efectivo.egresos)}`}
                    color={esperado.efectivo.egresos > 0 ? 'var(--ocupada)' : undefined}
                  />
                  <Renglon titulo="Retirado a caja fuerte" valor={`− ${formatoBs(esperado.efectivo.sangrias)}`} />
                  <div className="flex items-baseline justify-between gap-3 border-t border-[var(--linf)] py-2 font-semibold">
                    <dt>Esperado en la gaveta</dt>
                    <dd className="cifras-md shrink-0 tabular-nums">{formatoBs(esperado.efectivo.esperado)}</dd>
                  </div>
                </dl>
              </Seccion>

              <Seccion titulo="Ventas por método">
                {esperado.ventas.length === 0 ? (
                  <p className="px-3 py-3 text-sm text-[var(--sec)]">Todavía no hay cobros.</p>
                ) : (
                  <ul className="divide-y divide-[var(--lin)]">
                    {esperado.ventas.map((v) => (
                      <li key={v.codigo} className="flex min-h-[var(--control-h)] flex-wrap items-center justify-between gap-x-3 px-3 py-2 text-sm">
                        <b>{v.nombre}</b>
                        <span className="flex flex-wrap justify-end gap-x-3 tabular-nums">
                          <span>
                            <span className="text-xs text-[var(--sec)]">Conf. </span>
                            <span className="cifras-sm">{formatoBs(v.confirmado.total)}</span>
                          </span>
                          {v.pendiente.cantidad > 0 ? (
                            <span className="text-[var(--excedida)]">
                              <span className="text-xs">Pend. </span>
                              <span className="cifras-sm">{formatoBs(v.pendiente.total)}</span>
                            </span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Seccion>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function AccionSecundaria({
  icono,
  titulo,
  ayuda,
  onClick,
  cargando = false,
}: {
  icono: NombreIcono;
  titulo: string;
  ayuda: string;
  onClick: () => void;
  cargando?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={cargando}
      aria-busy={cargando}
      className="flex min-h-[var(--control-h)] items-start gap-2.5 rounded-md border border-[var(--linf)] bg-[var(--sup)] px-3 py-2 text-left transition-colors duration-150 hover:border-[var(--txt)] hover:bg-[var(--ele)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pano)] disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none"
    >
      <Icono nombre={icono} tamano={20} className="mt-0.5 shrink-0 text-[var(--sec)]" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-semibold">{cargando ? 'Preparando…' : titulo}</span>
        <span className="text-xs text-[var(--sec)]">{ayuda}</span>
      </span>
    </button>
  );
}

function Cifra({ titulo, valor, nota, acento }: { titulo: string; valor: string; nota?: string; acento?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 bg-[var(--sup)] px-3 py-2">
      <dt className="etiqueta texto-secundario">{titulo}</dt>
      <dd className="flex flex-col">
        <span className="cifras-lg break-words" style={acento ? { color: acento } : undefined}>
          {valor}
        </span>
        {nota ? <span className="text-xs text-[var(--sec)]">{nota}</span> : null}
      </dd>
    </div>
  );
}

function Seccion({ titulo, derecha, children }: { titulo: string; derecha?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)]" aria-label={titulo}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-1.5">
        <h3 className="etiqueta texto-secundario py-1">{titulo}</h3>
        {derecha}
      </div>
      {children}
    </section>
  );
}

function Renglon({ titulo, valor, color }: { titulo: string; valor: string; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="min-w-0 text-[var(--sec)]">{titulo}</dt>
      <dd className="cifras-sm shrink-0 tabular-nums" style={color ? { color } : undefined}>
        {valor}
      </dd>
    </div>
  );
}

function FilaMovimiento({ movimiento: m }: { movimiento: MovimientoCajaDetalle }) {
  const esEntrada = m.direccion === 'ENTRADA';
  return (
    <li className={`flex min-h-[46px] items-center justify-between gap-3 px-3 py-2 ${m.anulado ? 'opacity-60 line-through' : ''}`}>
      <div className="flex min-w-0 items-baseline gap-2.5">
        <span className="cifras-sm shrink-0 text-[var(--sec)]">{formatoHora(m.fecha)}</span>
        <span className="min-w-0 text-sm">
          <span className="font-semibold">{m.concepto}</span>
          <span className="block break-words text-xs text-[var(--sec)]">
            {ACCION_MOVIMIENTO[m.clase].corto}
            {m.motivo && m.clase !== 'SANGRIA' ? ` · ${m.motivo}` : ''}
            {' · '}
            {m.registradoPor}
            {m.autorizadoPor ? ` · autorizó ${m.autorizadoPor}` : ''}
            {m.anulado ? ' · anulado' : ''}
          </span>
        </span>
      </div>
      <span
        className="cifras-md shrink-0 tabular-nums"
        style={{ color: m.anulado ? 'var(--sec)' : esEntrada ? 'var(--libre)' : 'var(--ocupada)' }}
      >
        {formatoConSigno(esEntrada ? m.monto : -m.monto)}
      </span>
    </li>
  );
}
