'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import type { EntradaBitacora, FiltrosBitacora } from '@taco/shared';
import { BotonExportarExcel } from '@/components/productos/boton-exportar-excel';
import { Boton } from '@/components/ui/boton';
import { Icono } from '@/components/ui/icono';
import { descargarBitacoraExcel } from '@/services/exportar.service';
import { useBitacora, useBitacoraOpciones } from '@/hooks/use-ajustes';
import { desplazarFechaIso, fechaHoyLocal, formatoFechaHora, formatoFechaHoraCorta } from '@/utils/fecha';
import {
  cambiosLegibles,
  dispositivoLegible,
  ipLegible,
  nombreAccion,
  nombreEntidad,
  nombreModulo,
  tonoAccion,
} from './bitacora-legible';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const POR_PAGINA = [25, 50, 100] as const;

type Filtros = {
  usuarioId: string;
  modulo: string;
  accion: string;
  desde: string;
  hasta: string;
};

const SIN_FILTROS: Filtros = { usuarioId: '', modulo: '', accion: '', desde: '', hasta: '' };

const CLASE_CAMPO =
  'h-[var(--control-h)] w-full min-w-0 cursor-pointer rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)] hover:border-[var(--txt)]';

/** Chip de la acción: rojo para lo que anula, borra o falla; neutro para lo demás. */
function ChipAccion({ accion }: { accion: string }) {
  const peligro = tonoAccion(accion) === 'peligro';
  return (
    <span
      className={[
        'inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold',
        peligro ? 'bg-[var(--peligro)] text-white' : 'bg-[var(--ele)] text-[var(--txt)]',
      ].join(' ')}
    >
      {nombreAccion(accion)}
    </span>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="flex min-w-0 gap-1.5">
      <dt className="w-24 shrink-0 font-semibold text-[var(--sec)]">{titulo}</dt>
      <dd className="min-w-0 break-words text-[var(--txt)]">{valor}</dd>
    </div>
  );
}

/** Detalle de un evento: quién, cuándo, dónde y qué cambió, en palabras (no JSON). */
function DetalleEvento({ evento }: { evento: EntradaBitacora }) {
  const { filas, referencias } = useMemo(
    () => cambiosLegibles(evento.datosAntes, evento.datosDespues),
    [evento.datosAntes, evento.datosDespues],
  );
  const hayAntes = evento.datosAntes !== null && evento.datosAntes !== undefined;
  const dispositivo = dispositivoLegible(evento.dispositivo);
  const ip = ipLegible(evento.ip);

  return (
    <div className="grid min-w-0 gap-3 bg-[var(--bg)] px-3 py-3 text-sm md:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="min-w-0">
        <p className="mb-2 break-words text-[var(--txt)]">
          <b>{evento.usuario ?? 'El sistema'}</b> · {nombreAccion(evento.accion).toLowerCase()}
          {evento.entidad ? ` (${nombreEntidad(evento.entidad).toLowerCase()})` : ''}
          {evento.descripcion ? `: ${evento.descripcion}` : ''}
        </p>
        {filas.length > 0 ? (
          <div className="overflow-x-auto rounded-sm border border-[var(--lin)]">
            <table className="w-full min-w-[22rem] text-left text-[0.8125rem]">
              <thead className="bg-[var(--ele)] text-xs text-[var(--sec)]">
                <tr>
                  <th scope="col" className="px-2.5 py-1.5 font-semibold">
                    Dato
                  </th>
                  {hayAntes ? (
                    <th scope="col" className="px-2.5 py-1.5 font-semibold">
                      Antes
                    </th>
                  ) : null}
                  <th scope="col" className="px-2.5 py-1.5 font-semibold">
                    {hayAntes ? 'Después' : 'Valor'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--lin)]">
                {filas.map((f) => (
                  <tr key={f.clave} className="align-top">
                    <td className="px-2.5 py-1.5 font-medium text-[var(--sec)]">{f.campo}</td>
                    {hayAntes ? (
                      <td className="whitespace-pre-line break-words px-2.5 py-1.5 text-[var(--sec)]">{f.antes}</td>
                    ) : null}
                    <td
                      className={[
                        'whitespace-pre-line break-words px-2.5 py-1.5 text-[var(--txt)]',
                        hayAntes && f.cambio ? 'font-semibold' : '',
                      ].join(' ')}
                    >
                      {f.despues}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[var(--sec)]">Este evento no guardó datos de antes y después.</p>
        )}
        {hayAntes && filas.some((f) => f.cambio) ? (
          <p className="mt-1 text-xs text-[var(--sec)]">En negrita, lo que cambió.</p>
        ) : null}
        {referencias.length > 0 ? (
          <details className="mt-2 text-xs text-[var(--sec)]">
            <summary className="cursor-pointer select-none">Referencias internas ({referencias.length})</summary>
            <ul className="mt-1 flex flex-col gap-0.5">
              {referencias.map((r) => (
                <li key={r.campo} className="break-all">
                  {r.campo}: <span className="cifras-sm">{r.valor}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      <dl className="grid content-start gap-1.5 text-xs">
        <Dato titulo="Quién" valor={evento.usuario ?? 'El sistema'} />
        <Dato titulo="Cuándo" valor={formatoFechaHora(evento.fecha)} />
        <Dato titulo="Módulo" valor={nombreModulo(evento.modulo)} />
        <Dato titulo="Acción" valor={nombreAccion(evento.accion)} />
        {evento.sucursal ? <Dato titulo="Sucursal" valor={evento.sucursal} /> : null}
        {dispositivo ? <Dato titulo="Desde" valor={dispositivo} /> : null}
        {ip ? <Dato titulo="Dirección IP" valor={ip} /> : null}
      </dl>
    </div>
  );
}

export function SeccionBitacora() {
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState<number>(POR_PAGINA[0]);
  const [abierto, setAbierto] = useState<string | null>(null);

  // El texto de búsqueda espera a que se termine de escribir
  useEffect(() => {
    const espera = setTimeout(() => {
      const nuevo = texto.trim();
      if (nuevo !== buscar) {
        setBuscar(nuevo);
        setPagina(1);
        setAbierto(null);
      }
    }, 300);
    return () => clearTimeout(espera);
  }, [texto, buscar]);

  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const consultaFiltros: FiltrosBitacora = {
    pagina,
    porPagina,
    usuarioId: filtros.usuarioId || undefined,
    modulo: filtros.modulo || undefined,
    accion: filtros.accion || undefined,
    buscar: buscar || undefined,
    desde: filtros.desde || undefined,
    hasta: filtros.hasta || undefined,
  };
  const consulta = useBitacora(consultaFiltros, !rangoInvalido);
  const opciones = useBitacoraOpciones(
    rangoInvalido ? {} : { desde: consultaFiltros.desde, hasta: consultaFiltros.hasta },
    true,
  );

  const total = consulta.data?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const filas = consulta.data?.datos ?? [];
  const hayFiltros = Boolean(buscar || texto || Object.values(filtros).some(Boolean));

  const cambiar = (cambios: Partial<Filtros>) => {
    setFiltros((f) => ({ ...f, ...cambios }));
    setPagina(1);
    setAbierto(null);
  };

  const ultimosDias = (dias: number) => {
    const hoy = fechaHoyLocal();
    cambiar({ desde: desplazarFechaIso(hoy, -(dias - 1)), hasta: hoy });
  };

  const irAPagina = (n: number) => {
    setPagina(n);
    setAbierto(null);
  };

  if (consulta.isLoading && !consulta.data) return <EstadoCarga />;
  if (consulta.error) {
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }

  const desdeN = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hastaN = Math.min(total, pagina * porPagina);

  return (
    <MarcoAjustes
      titulo="Bitácora"
      descripcion="Todo lo que se hizo en el sistema y quién lo hizo. Toca un evento para ver el detalle. No se puede modificar ni borrar."
    >
      <div className="overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)]">
        {/* Filtros */}
        <div className="flex flex-col gap-2 border-b border-[var(--lin)] p-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="flex h-[var(--control-h)] min-w-0 flex-[1_1_16rem] items-center gap-2 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 hover:border-[var(--txt)]">
              <Icono nombre="buscar" tamano={16} className="shrink-0 text-[var(--sec)]" />
              <span className="sr-only">Buscar en la bitácora</span>
              <input
                type="search"
                value={texto}
                maxLength={80}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Buscar: venta N.º 9, un producto, un cliente…"
                className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-[var(--txt)] outline-none"
              />
            </label>
            <BotonExportarExcel
              onExportar={() =>
                descargarBitacoraExcel({
                  usuarioId: consultaFiltros.usuarioId,
                  accion: consultaFiltros.accion,
                  desde: consultaFiltros.desde,
                  hasta: consultaFiltros.hasta,
                })
              }
            />
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="etiqueta-campo">Módulo</span>
              <select className={CLASE_CAMPO} value={filtros.modulo} onChange={(e) => cambiar({ modulo: e.target.value })}>
                <option value="">Todos</option>
                {(opciones.data?.modulos ?? []).map((m) => (
                  <option key={m} value={m}>
                    {nombreModulo(m)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="etiqueta-campo">Acción</span>
              <select className={CLASE_CAMPO} value={filtros.accion} onChange={(e) => cambiar({ accion: e.target.value })}>
                <option value="">Todas</option>
                {(opciones.data?.acciones ?? []).map((a) => (
                  <option key={a} value={a}>
                    {nombreAccion(a)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="etiqueta-campo">Usuario</span>
              <select
                className={CLASE_CAMPO}
                value={filtros.usuarioId}
                onChange={(e) => cambiar({ usuarioId: e.target.value })}
              >
                <option value="">Todos</option>
                {(opciones.data?.usuarios ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="etiqueta-campo">Desde</span>
              <input
                type="date"
                className={CLASE_CAMPO}
                value={filtros.desde}
                onChange={(e) => cambiar({ desde: e.target.value })}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="etiqueta-campo">Hasta</span>
              <input
                type="date"
                className={CLASE_CAMPO}
                value={filtros.hasta}
                onChange={(e) => cambiar({ hasta: e.target.value })}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[var(--sec)]">Rápido:</span>
            {(
              [
                ['Hoy', 1],
                ['7 días', 7],
                ['30 días', 30],
              ] as const
            ).map(([etiqueta, dias]) => (
              <button
                key={etiqueta}
                type="button"
                onClick={() => ultimosDias(dias)}
                className="min-h-7 rounded-full border border-[var(--linf)] px-2.5 font-semibold text-[var(--txt)] hover:bg-[var(--ele)]"
              >
                {etiqueta}
              </button>
            ))}
            {hayFiltros ? (
              <button
                type="button"
                onClick={() => {
                  setTexto('');
                  setBuscar('');
                  setFiltros(SIN_FILTROS);
                  setPagina(1);
                  setAbierto(null);
                }}
                className="ml-auto min-h-7 font-semibold text-[var(--txt)] underline underline-offset-2"
              >
                Quitar filtros
              </button>
            ) : null}
          </div>
          {rangoInvalido ? (
            <p className="text-xs font-semibold text-[var(--peligro)]" role="alert">
              La fecha «Hasta» es anterior a «Desde».
            </p>
          ) : null}
        </div>

        {/* Lista de eventos: tocar uno abre su detalle */}
        {filas.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-[var(--sec)]">
            {hayFiltros ? 'Ningún evento coincide con los filtros.' : 'Todavía no hay eventos.'}
          </p>
        ) : (
          <>
            {/* Teléfono: filas apiladas */}
            <ul className="flex flex-col divide-y divide-[var(--lin)] md:hidden">
              {filas.map((e) => {
                const expandido = abierto === e.id;
                return (
                  <li key={e.id} className="min-w-0">
                    <button
                      type="button"
                      aria-expanded={expandido}
                      onClick={() => setAbierto(expandido ? null : e.id)}
                      className="flex min-h-11 w-full min-w-0 items-start gap-2 px-3 py-2 text-left hover:bg-[var(--ele)]"
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <ChipAccion accion={e.accion} />
                          <span className="text-xs text-[var(--sec)]">{nombreModulo(e.modulo)}</span>
                        </span>
                        <span className="break-words text-sm text-[var(--txt)]">
                          {e.descripcion ?? (e.entidad ? nombreEntidad(e.entidad) : nombreModulo(e.modulo))}
                        </span>
                        <span className="text-xs text-[var(--sec)]">
                          {e.usuario ?? 'El sistema'} · {formatoFechaHoraCorta(e.fecha)}
                        </span>
                      </span>
                      <Icono
                        nombre="chevron-abajo"
                        tamano={18}
                        className={['mt-1 shrink-0 text-[var(--sec)]', expandido ? 'rotate-180' : ''].join(' ')}
                      />
                    </button>
                    {expandido ? <DetalleEvento evento={e} /> : null}
                  </li>
                );
              })}
            </ul>

            {/* Escritorio: tabla */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[44rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--lin)] bg-[var(--ele)]">
                    <th scope="col" className="etiqueta w-40 px-3 py-2 text-left text-[var(--sec)]">
                      Fecha y hora
                    </th>
                    <th scope="col" className="etiqueta px-3 py-2 text-left text-[var(--sec)]">
                      Usuario
                    </th>
                    <th scope="col" className="etiqueta px-3 py-2 text-left text-[var(--sec)]">
                      Módulo
                    </th>
                    <th scope="col" className="etiqueta px-3 py-2 text-left text-[var(--sec)]">
                      Acción
                    </th>
                    <th scope="col" className="etiqueta px-3 py-2 text-left text-[var(--sec)]">
                      Qué pasó
                    </th>
                    <th scope="col" className="w-12 px-3 py-2">
                      <span className="sr-only">Ver detalle</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--lin)]">
                  {filas.map((e) => {
                    const expandido = abierto === e.id;
                    return (
                      <Fragment key={e.id}>
                        <tr
                          className={['cursor-pointer hover:bg-[var(--ele)]', expandido ? 'bg-[var(--ele)]' : ''].join(' ')}
                          onClick={() => setAbierto(expandido ? null : e.id)}
                        >
                          <td className="cifras-sm whitespace-nowrap px-3 py-2 text-[var(--sec)]">
                            {formatoFechaHoraCorta(e.fecha)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-semibold text-[var(--txt)]">
                            {e.usuario ?? 'El sistema'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-[var(--sec)]">{nombreModulo(e.modulo)}</td>
                          <td className="px-3 py-2">
                            <ChipAccion accion={e.accion} />
                          </td>
                          <td className="px-3 py-2 text-[var(--txt)]">
                            {e.descripcion ?? (e.entidad ? nombreEntidad(e.entidad) : '—')}
                          </td>
                          <td className="px-3 py-1 text-right">
                            <button
                              type="button"
                              aria-expanded={expandido}
                              aria-label={expandido ? 'Cerrar el detalle' : 'Ver el detalle'}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setAbierto(expandido ? null : e.id);
                              }}
                              className="inline-flex h-[var(--control-h)] w-[var(--control-h)] items-center justify-center rounded-sm text-[var(--sec)] hover:bg-[var(--sup)] hover:text-[var(--txt)]"
                            >
                              <Icono nombre="chevron-abajo" tamano={18} className={expandido ? 'rotate-180' : ''} />
                            </button>
                          </td>
                        </tr>
                        {expandido ? (
                          <tr>
                            <td colSpan={6} className="p-0">
                              <DetalleEvento evento={e} />
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Paginado */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lin)] bg-[var(--ele)] px-3 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sec)]">
            <span>
              {total === 0 ? 'Sin eventos' : `Eventos ${desdeN}–${hastaN} de ${total}`}
              {consulta.isFetching ? ' · actualizando…' : ''}
            </span>
            <label className="flex items-center gap-1.5">
              <span>Mostrar</span>
              <select
                className="h-8 cursor-pointer rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-1.5 text-xs text-[var(--txt)]"
                value={porPagina}
                onChange={(e) => {
                  setPorPagina(Number(e.target.value));
                  irAPagina(1);
                }}
              >
                {POR_PAGINA.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <Boton
              variante="secundario"
              className="!px-3"
              disabled={pagina <= 1 || consulta.isFetching}
              onClick={() => irAPagina(Math.max(1, pagina - 1))}
            >
              Anterior
            </Boton>
            <span className="text-xs text-[var(--sec)]">
              Página {pagina} de {totalPaginas}
            </span>
            <Boton
              variante="secundario"
              className="!px-3"
              disabled={pagina >= totalPaginas || consulta.isFetching}
              onClick={() => irAPagina(pagina + 1)}
            >
              Siguiente
            </Boton>
          </div>
        </footer>
      </div>
    </MarcoAjustes>
  );
}
