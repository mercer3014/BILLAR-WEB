'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { Alerta, PanelDueno } from '@taco/shared';
import { EnlaceBoton } from '@/components/ui/enlace-boton';
import { formatoBs } from '@/utils/formato';
import { formatoHora, tiempoRelativo } from '@/utils/fecha';

type Props = {
  panel: PanelDueno;
  ahora: Date | null;
};

export function TableroPanel({ panel, ahora }: Props) {
  const [verTodas, setVerTodas] = useState(false);
  const destacadas = verTodas ? panel.alertas : panel.alertas.slice(0, 3);
  const reloj = ahora ?? new Date(panel.actualizadoEn);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Tarjeta titulo="Ahora">
        <p className="cifras-xl">{panel.ahora.ocupacionPct}%</p>
        <p className="mt-1 text-sm">
          {panel.ahora.mesasEnUso} de {panel.ahora.mesasTotal} mesas en uso
        </p>
        <p className="mt-3 text-sm text-[var(--sec)]">Por cobrar</p>
        <p className="cifras-lg texto-acento">{formatoBs(panel.ahora.porCobrar)}</p>
      </Tarjeta>

      <Tarjeta titulo="Hoy">
        <p className="cifras-xl">{formatoBs(panel.hoy.ventasHoy)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          <Variacion direccion={panel.hoy.direccion} pct={panel.hoy.variacionPct} />
          <span className="text-[var(--sec)]">vs ayer a esta hora ({formatoBs(panel.hoy.ventasAyerMismaHora)})</span>
        </p>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm min-[400px]:grid-cols-3">
          <Dato etiqueta="Ticket" valor={formatoBs(panel.hoy.ticketPromedio)} />
          <Dato etiqueta="Tiempo" valor={formatoBs(panel.hoy.tiempo)} />
          <Dato etiqueta="Consumo" valor={formatoBs(panel.hoy.consumo)} />
        </dl>
      </Tarjeta>

      <Tarjeta titulo="Cajas" className="lg:col-span-2">
        {panel.cajas.abiertas.length === 0 ? (
          <p className="text-sm text-[var(--sec)]">No hay turnos abiertos.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {panel.cajas.abiertas.map((turno) => (
              <li key={turno.turnoId} className="rounded-md border border-[var(--lin)] px-3 py-2">
                <p className="font-semibold">
                  {turno.caja}
                  <span className="font-normal text-[var(--sec)]"> · {turno.cajero}</span>
                </p>
                {panel.sucursalId === 'todas' ? <p className="text-sm text-[var(--sec)]">{turno.sucursalNombre}</p> : null}
                <p className="mt-1 text-sm">Desde {formatoHora(turno.abiertoEn)} · {tiempoRelativo(turno.abiertoEn, reloj)}</p>
                <p className="cifras-md mt-1">
                  {turno.efectivoEsperado == null ? 'Efectivo esperado oculto' : `Esperado ${formatoBs(turno.efectivoEsperado)}`}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Cierre cierre={panel.cajas.ultimoCierre} varias={panel.sucursalId === 'todas'} />
      </Tarjeta>

      <Tarjeta titulo="Alertas" className="lg:col-span-2">
        {panel.alertas.length === 0 ? (
          <p className="text-sm text-[var(--sec)]">No hay alertas.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {destacadas.map((alerta) => (
              <FilaAlerta key={alerta.id} alerta={alerta} ahora={reloj} />
            ))}
          </ul>
        )}
        {panel.alertas.length > 3 ? (
          <button
            type="button"
            className="mt-3 min-h-[var(--control-h)] px-1 text-sm font-semibold underline-offset-2 hover:underline"
            onClick={() => setVerTodas((v) => !v)}
          >
            {verTodas ? 'Ver menos' : 'Ver todas'}
          </button>
        ) : null}
      </Tarjeta>

      {panel.porSucursal ? (
        <Tarjeta titulo="Por sucursal" className="lg:col-span-2">
          <ul className="flex flex-col gap-2">
            {panel.porSucursal.map((fila) => (
              <li
                key={fila.sucursalId}
                className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-md border border-[var(--lin)] px-3 py-2 sm:grid-cols-4 sm:items-center"
              >
                <p className="col-span-2 font-semibold sm:col-span-1">{fila.nombre}</p>
                <p className="cifras-md">{formatoBs(fila.ventasHoy)}</p>
                <p className="text-sm">{fila.ocupacionPct}% ocupación</p>
                <p className="text-sm text-[var(--sec)]">
                  {fila.alertas === 1 ? '1 alerta' : `${fila.alertas} alertas`}
                </p>
              </li>
            ))}
          </ul>
        </Tarjeta>
      ) : null}
    </div>
  );
}

function Tarjeta({ titulo, children, className = '' }: { titulo: string; children: ReactNode; className?: string }) {
  return (
    <section className={['rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3 lg:p-4', className].join(' ')}>
      <h2 className="etiqueta texto-secundario">{titulo}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--sec)]">{etiqueta}</dt>
      <dd className="cifras-md truncate tabular-nums" title={valor}>
        {valor}
      </dd>
    </div>
  );
}

function Variacion({ direccion, pct }: { direccion: PanelDueno['hoy']['direccion']; pct: number | null }) {
  const color =
    direccion === 'sube' ? 'text-[var(--libre)]' : direccion === 'baja' ? 'text-[var(--peligro)]' : 'text-[var(--sec)]';
  const flecha = direccion === 'sube' ? '↑' : direccion === 'baja' ? '↓' : '→';
  const palabra = direccion === 'sube' ? 'Sube' : direccion === 'baja' ? 'Baja' : 'Igual';
  const cifra = pct == null ? 'sin base de ayer' : `${Math.abs(pct).toLocaleString('es-BO')} %`;
  return (
    <span className={['font-semibold', color].join(' ')}>
      <span aria-hidden>{flecha} </span>
      <span className="sr-only">{palabra} </span>
      {cifra}
    </span>
  );
}

function Cierre({ cierre, varias }: { cierre: PanelDueno['cajas']['ultimoCierre']; varias: boolean }) {
  if (!cierre) {
    return <p className="mt-3 text-sm text-[var(--sec)]">Todavía no hay un cierre.</p>;
  }
  const color = cierre.diferencia > 0 ? 'text-[var(--libre)]' : cierre.diferencia < 0 ? 'text-[var(--peligro)]' : 'text-[var(--sec)]';
  const texto =
    cierre.diferencia > 0 ? 'Sobrante' : cierre.diferencia < 0 ? 'Faltante' : 'Sin diferencia';
  return (
    <div className="mt-3 border-t border-[var(--lin)] pt-3">
      <p className="etiqueta texto-secundario">Último cierre</p>
      <p className="mt-2 text-sm">
        {cierre.caja} · {cierre.cajero}
        {varias ? ` · ${cierre.sucursalNombre}` : ''} · {formatoHora(cierre.cerradoEn)}
      </p>
      <p className={['cifras-md mt-1 font-semibold', color].join(' ')}>
        {texto} {formatoBs(Math.abs(cierre.diferencia))}
      </p>
    </div>
  );
}

function FilaAlerta({ alerta, ahora }: { alerta: Alerta; ahora: Date }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[var(--lin)] px-3 py-2">
      <div className="min-w-0">
        <p className={alerta.gravedad === 'urgente' ? 'font-semibold text-[var(--peligro)]' : 'font-semibold'}>{alerta.titulo}</p>
        <p className="mt-1 text-sm text-[var(--sec)]">{alerta.detalle}</p>
        <p className="mt-1 text-xs text-[var(--sec)]">
          {tiempoRelativo(alerta.desde, ahora)}
          {alerta.monto != null ? ` · ${formatoBs(alerta.monto)}` : ''}
        </p>
      </div>
      <EnlaceBoton href={alerta.enlace} variante="secundario">
        Ir
      </EnlaceBoton>
    </li>
  );
}

export function useAhoraCadaSegundo(): Date | null {
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    const actualizar = () => setAhora(new Date());
    actualizar();
    const id = setInterval(actualizar, 1000);
    return () => clearInterval(id);
  }, []);
  return ahora;
}
