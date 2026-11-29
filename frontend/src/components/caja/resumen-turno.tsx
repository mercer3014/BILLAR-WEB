'use client';

import type { ReactNode } from 'react';
import type { ClaseMovimientoCaja, MovimientoCajaDetalle, ResumenTurnoCaja } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { formatoConSigno, formatoDia, NOMBRE_CLASE } from '@/utils/caja-vista';
import { formatoFechaHoraCorta, formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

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

  return (
    <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-4">
      <header className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="titulo-lg">
            Turno N.º {turno.numero} · {turno.caja.nombre}
          </h2>
          <p className="text-sm text-[var(--sec)]">
            {turno.cajero.nombre} · abierto {formatoFechaHoraCorta(turno.abiertoEn)} · jornada{' '}
            {formatoDia(turno.fechaOperativa)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Acciones de caja">
          {puedeMover ? (
            <>
              <Boton onClick={() => onMovimiento('SANGRIA')}>Sangría</Boton>
              <Boton onClick={() => onMovimiento('INGRESO')}>Ingreso</Boton>
              <Boton onClick={() => onMovimiento('EGRESO')}>Egreso</Boton>
            </>
          ) : null}
          {puedeVerReporte ? (
            <Boton onClick={onReporteX} disabled={cargandoReporte} aria-busy={cargandoReporte}>
              Reporte X
            </Boton>
          ) : null}
          {puedeCerrar ? (
            <Boton variante="primario" className="max-sm:col-span-2" onClick={onCerrar}>
              Cerrar caja
            </Boton>
          ) : null}
        </div>
      </header>

      {!puedeCerrar ? (
        <p className="text-sm text-[var(--sec)]">
          Este turno es de {turno.cajero.nombre}: lo cierra esa persona o un encargado.
        </p>
      ) : null}

      <dl className="grid grid-cols-2 gap-px border border-[var(--lin)] bg-[var(--lin)] lg:grid-cols-4">
        <Cifra titulo="Fondo inicial" valor={formatoBs(turno.fondoInicial)} />
        <Cifra titulo="Cobros del turno" valor={String(turno.cantidadCobros)} />
        <Cifra
          titulo="Por verificar"
          valor={formatoBs(porVerificar)}
          nota={`${turno.pendientes.length} sin confirmar, no es efectivo`}
        />
        {esperado ? (
          <Cifra titulo="Efectivo esperado" valor={formatoBs(esperado.efectivo.esperado)} />
        ) : (
          <Cifra titulo="Efectivo esperado" valor="Oculto" nota="El arqueo se cuenta a ciegas" />
        )}
      </dl>

      {turno.cuentasAbiertas.length > 0 ? (
        <p className="border border-[var(--linf)] border-l-4 border-l-[var(--excedida)] bg-[var(--sup)] px-4 py-3 text-sm">
          <b>
            {turno.cuentasAbiertas.length === 1
              ? 'Hay 1 cuenta abierta'
              : `Hay ${turno.cuentasAbiertas.length} cuentas abiertas`}
            .
          </b>{' '}
          Cóbralas antes de cerrar la caja:{' '}
          {turno.cuentasAbiertas.map((c) => c.mesa ?? `cuenta N.º ${c.numero}`).join(', ')}.
        </p>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Seccion titulo="Movimientos">
          {turno.movimientos.length === 0 ? (
            <p className="px-4 py-4 text-sm text-[var(--sec)]">Todavía no hay sangrías, ingresos ni egresos.</p>
          ) : (
            <ul className="divide-y divide-[var(--lin)]">
              {[...turno.movimientos].reverse().map((m) => (
                <FilaMovimiento key={m.id} movimiento={m} />
              ))}
            </ul>
          )}
        </Seccion>

        <div className="flex min-w-0 flex-col gap-4">
          {turno.pendientes.length > 0 && !ocultarPendientes ? (
            <Seccion titulo="Por verificar (QR, tarjeta, transferencia)">
              <ul className="divide-y divide-[var(--lin)]">
                {turno.pendientes.map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-3 px-4 py-3">
                    <span className="min-w-0 text-sm">
                      <b>{p.metodo}</b> · {p.mesa ?? 'Mostrador'} · cuenta N.º {p.cuentaNumero}
                      <span className="block break-words text-xs text-[var(--sec)]">
                        {formatoHora(p.fecha)}
                        {p.referencia ? ` · Ref. ${p.referencia}` : ''}
                      </span>
                    </span>
                    <span className="cifras-md shrink-0">{formatoBs(p.monto)}</span>
                  </li>
                ))}
              </ul>
            </Seccion>
          ) : null}

          {esperado ? (
            <>
              <Seccion titulo="Cómo se forma el esperado">
                <dl className="flex flex-col gap-1.5 px-4 py-3 text-sm">
                  <Renglon titulo="Fondo inicial" valor={formatoBs(esperado.efectivo.fondoInicial)} />
                  <Renglon titulo="Cobros en efectivo" valor={`+ ${formatoBs(esperado.efectivo.cobros)}`} />
                  <Renglon titulo="Ingresos" valor={`+ ${formatoBs(esperado.efectivo.ingresos)}`} />
                  <Renglon titulo="Egresos" valor={`− ${formatoBs(esperado.efectivo.egresos)}`} />
                  <Renglon titulo="Sangrías" valor={`− ${formatoBs(esperado.efectivo.sangrias)}`} />
                  <div className="flex justify-between gap-3 border-t border-[var(--linf)] pt-2 font-semibold">
                    <dt>Esperado en la gaveta</dt>
                    <dd className="cifras-md shrink-0">{formatoBs(esperado.efectivo.esperado)}</dd>
                  </div>
                </dl>
              </Seccion>

              <Seccion titulo="Ventas por método">
                {esperado.ventas.length === 0 ? (
                  <p className="px-4 py-4 text-sm text-[var(--sec)]">Todavía no hay cobros.</p>
                ) : (
                  <ul className="divide-y divide-[var(--lin)]">
                    {esperado.ventas.map((v) => (
                      <li key={v.codigo} className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 text-sm">
                        <b>{v.nombre}</b>
                        <span className="flex flex-wrap justify-end gap-x-4">
                          <span>
                            Confirmado <span className="cifras-md">{formatoBs(v.confirmado.total)}</span>
                          </span>
                          {v.pendiente.cantidad > 0 ? (
                            <span className="text-[var(--excedida)]">
                              Pendiente <span className="cifras-md">{formatoBs(v.pendiente.total)}</span>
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

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-[var(--sup)] px-4 py-3">
      <dt className="etiqueta texto-secundario">{titulo}</dt>
      <dd className="flex flex-col">
        <span className="cifras-xl break-words">{valor}</span>
        {nota ? <span className="text-xs text-[var(--sec)]">{nota}</span> : null}
      </dd>
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="min-w-0 border border-[var(--linf)] bg-[var(--sup)]" aria-label={titulo}>
      <h3 className="etiqueta texto-secundario border-b border-[var(--lin)] px-4 py-3">{titulo}</h3>
      {children}
    </section>
  );
}

function Renglon({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="min-w-0">{titulo}</dt>
      <dd className="cifras-md shrink-0">{valor}</dd>
    </div>
  );
}

function FilaMovimiento({ movimiento: m }: { movimiento: MovimientoCajaDetalle }) {
  return (
    <li className={`flex items-baseline justify-between gap-3 px-4 py-3 ${m.anulado ? 'line-through' : ''}`}>
      <span className="min-w-0 text-sm">
        <b>{NOMBRE_CLASE[m.clase]}</b>
        {m.motivo && m.clase !== 'SANGRIA' ? ` · ${m.motivo}` : ''}
        <span className="block break-words">{m.concepto}</span>
        <span className="block text-xs text-[var(--sec)]">
          {formatoHora(m.fecha)} · {m.registradoPor}
          {m.autorizadoPor ? ` · autorizó ${m.autorizadoPor}` : ''}
          {m.anulado ? ' · anulado' : ''}
        </span>
      </span>
      <span className="cifras-md shrink-0">{formatoConSigno(m.direccion === 'ENTRADA' ? m.monto : -m.monto)}</span>
    </li>
  );
}
