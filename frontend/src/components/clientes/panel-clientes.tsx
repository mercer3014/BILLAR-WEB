'use client';

import { useDeferredValue, useState, type HTMLAttributes, type ReactNode } from 'react';
import type { ClienteDetalle, EstadoCuentaCliente } from '@taco/shared';
import { DialogoCliente } from '@/components/clientes/dialogo-cliente';
import { DialogoCobrarFiado } from '@/components/clientes/dialogo-cobrar-fiado';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { CampoTexto } from '@/components/ui/campos';
import { Chip } from '@/components/ui/chip';
import { avisar, confirmar } from '@/components/ui/dialogo';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { Icono } from '@/components/ui/icono';
import {
  useClientes,
  useEstadoCuentaCliente,
  useInvalidarClientesYReservas,
} from '@/hooks/use-clientes';
import { eliminarCliente } from '@/services/clientes.service';
import { formatoFechaHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

type Props = {
  puedeEditar: boolean;
  puedeCobrar: boolean;
  buscarSincronizado?: string;
  onBuscarSincronizado?: (valor: string) => void;
  /** Pestañas «Clientes | Reservas»: van en la misma fila que el buscador para ahorrar alto */
  pestanas?: ReactNode;
  /** Acciones extra de la cabecera (p. ej. «Exportar») */
  acciones?: ReactNode;
  /** Atributos del contenido (rol de panel de la pestaña) */
  propsContenido?: HTMLAttributes<HTMLDivElement>;
};

type FiltroSaldo = 'todos' | 'conSaldo' | 'sinSaldo';

const FILTROS: { valor: FiltroSaldo; texto: string }[] = [
  { valor: 'todos', texto: 'Todos' },
  { valor: 'conSaldo', texto: 'Con saldo' },
  { valor: 'sinSaldo', texto: 'Sin saldo' },
];

type DialogoActivo =
  | { tipo: 'crear' }
  | { tipo: 'editar'; cliente: ClienteDetalle }
  | { tipo: 'cobrar'; estadoCuenta: EstadoCuentaCliente; cuentaId?: string | null };

const ETIQUETA_TIPO: Record<ClienteDetalle['tipo'], string> = {
  PERSONA: 'Persona',
  GRUPO: 'Grupo',
  EMPRESA: 'Empresa',
};

const COLORES_AVATAR = ['#b45309', '#1d4ed8', '#b91c1c', '#6d28d9', '#047857', '#4b5563'] as const;

function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0] ?? ''}${partes[1]![0] ?? ''}`.toUpperCase();
}

function colorAvatar(clave: string): string {
  let hash = 0;
  for (let i = 0; i < clave.length; i += 1) hash = (hash * 31 + clave.charCodeAt(i)) >>> 0;
  return COLORES_AVATAR[hash % COLORES_AVATAR.length]!;
}

export function PanelClientes({
  puedeEditar,
  puedeCobrar,
  buscarSincronizado,
  onBuscarSincronizado,
  pestanas,
  acciones,
  propsContenido,
}: Props) {
  const invalidar = useInvalidarClientesYReservas();
  const [busquedaLocal, setBusquedaLocal] = useState('');
  const busqueda = buscarSincronizado ?? busquedaLocal;
  const setBusqueda = onBuscarSincronizado ?? setBusquedaLocal;
  const [filtroSaldo, setFiltroSaldo] = useState<FiltroSaldo>('todos');
  const buscar = useDeferredValue(busqueda.trim());
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState<DialogoActivo | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const lista = useClientes(buscar, true);
  const todosClientes = lista.data ?? [];
  const totalPorCobrar = todosClientes.reduce((acc, c) => acc + c.saldoPendiente, 0);
  const cantidadConSaldo = todosClientes.filter((c) => c.saldoPendiente > 0).length;
  const cantidades: Record<FiltroSaldo, number> = {
    todos: todosClientes.length,
    conSaldo: cantidadConSaldo,
    sinSaldo: todosClientes.length - cantidadConSaldo,
  };
  const clientes =
    filtroSaldo === 'conSaldo'
      ? todosClientes.filter((c) => c.saldoPendiente > 0)
      : filtroSaldo === 'sinSaldo'
        ? todosClientes.filter((c) => c.saldoPendiente <= 0)
        : todosClientes;

  const clienteActivoId =
    seleccionadoId && clientes.some((c) => c.id === seleccionadoId)
      ? seleccionadoId
      : (clientes[0]?.id ?? null);

  const detalle = useEstadoCuentaCliente(clienteActivoId, true);

  const alEliminar = async (cliente: ClienteDetalle) => {
    const ok = await confirmar({
      titulo: `Eliminar a ${cliente.nombre}`,
      mensaje:
        'El cliente dejará de aparecer en la lista activa. Su historial de cuentas y pagos se conservará.',
      confirmarTexto: 'Eliminar',
      cancelarTexto: 'Cancelar',
    });
    if (!ok) return;

    setEliminando(true);
    try {
      await eliminarCliente(cliente.id);
      if (seleccionadoId === cliente.id) setSeleccionadoId(null);
      invalidar();
      await avisar({
        titulo: 'Cliente eliminado',
        mensaje: `${cliente.nombre} fue dado de baja.`,
      });
    } catch (err) {
      await avisar({
        titulo: 'No se pudo eliminar',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEliminando(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {/* Cabecera compacta: pestañas, buscador, filtro y acciones (una fila en escritorio, dos en teléfono) */}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {pestanas}
        <div className="min-w-[12rem] flex-1">
          <CampoTexto
            etiqueta="Buscar cliente por nombre, teléfono o documento"
            placeholder="Buscar cliente…"
            buscador
            valor={busqueda}
            onCambio={setBusqueda}
            autoComplete="off"
          />
        </div>
        <FilaDesplazable etiqueta="Filtrar clientes por saldo">
          <div
            className="inline-flex flex-nowrap overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)]"
            role="group"
            aria-label="Filtrar clientes por saldo"
          >
            {FILTROS.map((f) => (
              <button
                key={f.valor}
                type="button"
                aria-pressed={filtroSaldo === f.valor}
                onClick={() => setFiltroSaldo(f.valor)}
                className={[
                  'h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--linf)] px-3 text-xs font-semibold first:border-l-0',
                  filtroSaldo === f.valor ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                ].join(' ')}
              >
                {f.texto} <span className="cifras-sm opacity-75">{cantidades[f.valor]}</span>
              </button>
            ))}
          </div>
        </FilaDesplazable>
        <div className="flex shrink-0 items-center gap-2">
          {acciones}
          {puedeEditar ? (
            <Boton variante="primario" className="!px-4" onClick={() => setDialogo({ tipo: 'crear' })}>
              <Icono nombre="mas" tamano={18} />
              Nuevo cliente
            </Boton>
          ) : null}
        </div>
      </div>

      {/* Cifras en línea: etiqueta pequeña + cifra */}
      <dl className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1 text-sm" aria-label="Resumen de clientes">
        <div className="flex items-baseline gap-1.5">
          <dt className="etiqueta texto-secundario">Clientes</dt>
          <dd className="cifras-sm tabular-nums">{todosClientes.length}</dd>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt className="etiqueta texto-secundario">Por cobrar</dt>
          <dd
            className="cifras-sm tabular-nums"
            style={totalPorCobrar > 0 ? { color: 'var(--excedida)' } : undefined}
          >
            {formatoBs(totalPorCobrar)}
          </dd>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt className="etiqueta texto-secundario">Con saldo</dt>
          <dd className="cifras-sm tabular-nums">{cantidadConSaldo}</dd>
        </div>
      </dl>

      <div {...propsContenido} className="flex min-w-0 flex-col gap-3 outline-none">
      {lista.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-4 text-center" role="alert">
          <p className="text-sm text-[var(--sec)]">{lista.error.message}</p>
          <Boton variante="primario" onClick={() => void lista.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-12">
          {/* Lista densa de clientes */}
          <section
            className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--sup)] lg:col-span-7"
            aria-label="Lista de clientes"
          >
            <header className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-[var(--lin)] bg-[var(--ele)] px-3 py-2 sm:grid-cols-[1fr_6.5rem_6.5rem]">
              <span className="etiqueta text-[var(--sec)]">Cliente</span>
              <span className="etiqueta hidden text-right text-[var(--sec)] sm:block">Límite</span>
              <span className="etiqueta text-right text-[var(--sec)]">Saldo</span>
            </header>

            {lista.isPending ? (
              <div className="flex flex-col gap-1.5 p-3" aria-busy="true">
                <div className="h-11 animate-pulse rounded-sm bg-[var(--ele)]" />
                <div className="h-11 animate-pulse rounded-sm bg-[var(--ele)]" />
                <div className="h-11 animate-pulse rounded-sm bg-[var(--ele)]" />
              </div>
            ) : clientes.length === 0 ? (
              <p className="p-4 text-center text-sm text-[var(--sec)]">
                {buscar || filtroSaldo !== 'todos'
                  ? 'Ningún cliente coincide con el filtro actual.'
                  : 'Todavía no hay clientes registrados.'}
              </p>
            ) : (
              <ul className="max-h-[65dvh] divide-y divide-[var(--lin)] overflow-y-auto">
                {clientes.map((c) => {
                  const activo = c.id === clienteActivoId;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setSeleccionadoId(c.id)}
                        aria-current={activo ? 'true' : undefined}
                        className={[
                          'grid min-h-[48px] w-full grid-cols-[1fr_auto] items-center gap-3 px-3 py-1.5 text-left sm:grid-cols-[1fr_6.5rem_6.5rem]',
                          activo
                            ? 'bg-[var(--ele)]'
                            : 'bg-transparent hover:bg-[var(--ele)]/50',
                        ].join(' ')}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: colorAvatar(c.id) }}
                            aria-hidden
                          >
                            {inicialesDe(c.nombre)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{c.nombre}</p>
                            <p className="truncate text-xs text-[var(--sec)]">
                              {c.telefono ?? ETIQUETA_TIPO[c.tipo]}
                              {c.documento ? ` · ${c.tipoDocumento ?? 'Doc.'} ${c.documento}` : ''}
                            </p>
                          </div>
                        </div>

                        <span className="cifras-sm hidden text-right text-[var(--sec)] tabular-nums sm:block">
                          {formatoBs(c.limiteCredito)}
                        </span>

                        <span
                          className="cifras-md text-right tabular-nums"
                          style={{ color: c.saldoPendiente > 0 ? 'var(--excedida)' : 'var(--sec)' }}
                        >
                          {formatoBs(c.saldoPendiente)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Ficha y estado de cuenta */}
          <section
            className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--sup)] lg:col-span-5"
            aria-label="Ficha y estado de cuenta"
          >
            {!clienteActivoId ? (
              <p className="p-4 text-center text-sm text-[var(--sec)]">
                Selecciona un cliente para ver su ficha y estado de cuenta.
              </p>
            ) : detalle.isPending ? (
              <div className="flex flex-col gap-2.5 p-4" aria-busy="true">
                <div className="h-7 w-40 animate-pulse rounded-sm bg-[var(--ele)]" />
                <div className="h-20 animate-pulse rounded-md bg-[var(--ele)]" />
                <div className="h-24 animate-pulse rounded-md bg-[var(--ele)]" />
              </div>
            ) : detalle.isError ? (
              <div className="flex flex-col items-center gap-3 p-4 text-center" role="alert">
                <p className="text-sm text-[var(--sec)]">{detalle.error.message}</p>
                <Boton onClick={() => void detalle.refetch()}>Reintentar</Boton>
              </div>
            ) : detalle.data ? (
              <FichaClienteDetalle
                estadoCuenta={detalle.data}
                puedeEditar={puedeEditar}
                puedeCobrar={puedeCobrar}
                eliminando={eliminando}
                onEditar={() => setDialogo({ tipo: 'editar', cliente: detalle.data.cliente })}
                onEliminar={() => void alEliminar(detalle.data.cliente)}
                onCobrar={(cuentaId) => setDialogo({ tipo: 'cobrar', estadoCuenta: detalle.data, cuentaId })}
              />
            ) : null}
          </section>
        </div>
      )}

      </div>

      {dialogo?.tipo === 'crear' ? (
        <DialogoCliente
          key="crear"
          cliente={null}
          onCerrar={() => setDialogo(null)}
          onGuardado={(nuevo) => {
            setSeleccionadoId(nuevo.id);
            setDialogo(null);
          }}
        />
      ) : null}

      {dialogo?.tipo === 'editar' ? (
        <DialogoCliente
          key={dialogo.cliente.id}
          cliente={dialogo.cliente}
          onCerrar={() => setDialogo(null)}
          onGuardado={() => setDialogo(null)}
        />
      ) : null}

      {dialogo?.tipo === 'cobrar' ? (
        <DialogoCobrarFiado
          key={`${dialogo.estadoCuenta.cliente.id}-${dialogo.cuentaId ?? 'general'}`}
          estadoCuenta={dialogo.estadoCuenta}
          cuentaInicialId={dialogo.cuentaId}
          onCerrar={() => setDialogo(null)}
          onCobrado={async (res) => {
            setDialogo(null);
            await avisar({
              titulo: 'Cobro de fiado registrado',
              mensaje:
                `Se cobró ${formatoBs(res.montoCobrado)} a ${res.clienteNombre}. ` +
                (res.cambio > 0 ? `Cambio: ${formatoBs(res.cambio)}. ` : '') +
                `Saldo restante: ${formatoBs(res.saldoRestante)}.`,
            });
          }}
        />
      ) : null}
    </div>
  );
}

function FichaClienteDetalle({
  estadoCuenta,
  puedeEditar,
  puedeCobrar,
  eliminando,
  onEditar,
  onEliminar,
  onCobrar,
}: {
  estadoCuenta: EstadoCuentaCliente;
  puedeEditar: boolean;
  puedeCobrar: boolean;
  eliminando: boolean;
  onEditar: () => void;
  onEliminar: () => void;
  onCobrar: (cuentaId?: string | null) => void;
}) {
  const { cliente, saldoTotal, disponible, cuentasPendientes, historial } = estadoCuenta;

  return (
    <div className="flex flex-col divide-y divide-[var(--lin)]">
      {/* Encabezado de ficha */}
      <div className="flex flex-col gap-3 p-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
              style={{ backgroundColor: colorAvatar(cliente.id) }}
              aria-hidden
            >
              {inicialesDe(cliente.nombre)}
            </span>
            <div className="min-w-0">
              <h2 className="titulo-md truncate">{cliente.nombre}</h2>
              <p className="truncate text-xs text-[var(--sec)]">
                {ETIQUETA_TIPO[cliente.tipo]}
                {cliente.telefono ? ` · ${cliente.telefono}` : ''}
                {cliente.documento ? ` · ${cliente.tipoDocumento ?? 'Doc.'} ${cliente.documento}` : ''}
              </p>
            </div>
          </div>
          {puedeEditar ? (
            <div className="flex shrink-0 gap-0.5">
              <BotonIcono icono="lapiz" etiqueta={`Editar ${cliente.nombre}`} onClick={onEditar} />
              <BotonIcono
                icono="basurero"
                etiqueta={`Eliminar ${cliente.nombre}`}
                peligro
                disabled={eliminando}
                onClick={onEliminar}
              />
            </div>
          ) : null}
        </div>

        {/* Bloque por cobrar destacado si tiene deuda, más métricas compactas */}
        {saldoTotal > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border-2 border-[var(--excedida)] bg-[var(--bg)] px-3 py-2">
            <div>
              <p className="etiqueta text-[var(--excedida)]">Por cobrar</p>
              <p className="cifras-lg text-[var(--excedida)]">{formatoBs(saldoTotal)}</p>
            </div>
            {puedeCobrar ? (
              <Boton variante="primario" className="!px-3.5" onClick={() => onCobrar(null)}>
                Cobrar fiado
              </Boton>
            ) : null}
          </div>
        ) : null}

        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--lin)]">
          <div className="min-w-0 bg-[var(--bg)] px-2 py-2 sm:px-2.5">
            <dt className="etiqueta text-[var(--sec)]">Saldo</dt>
            <dd className="cifras-sm mt-0.5 truncate tabular-nums" title={formatoBs(saldoTotal)}>
              {formatoBs(saldoTotal)}
            </dd>
          </div>
          <div className="min-w-0 bg-[var(--bg)] px-2 py-2 sm:px-2.5">
            <dt className="etiqueta text-[var(--sec)]">Límite</dt>
            <dd className="cifras-sm mt-0.5 truncate tabular-nums" title={formatoBs(cliente.limiteCredito)}>
              {formatoBs(cliente.limiteCredito)}
            </dd>
          </div>
          <div className="min-w-0 bg-[var(--bg)] px-2 py-2 sm:px-2.5">
            <dt className="etiqueta text-[var(--sec)]">Disponible</dt>
            <dd className="cifras-sm mt-0.5 truncate tabular-nums" title={formatoBs(disponible)}>
              {formatoBs(disponible)}
            </dd>
          </div>
        </dl>

        {/* Datos adicionales solo si existen */}
        {cliente.correo || cliente.razonSocial || cliente.notas ? (
          <dl className="grid grid-cols-1 gap-x-3 gap-y-1.5 text-xs sm:grid-cols-2">
            {cliente.correo ? (
              <div>
                <dt className="text-[var(--sec)]">Correo</dt>
                <dd className="break-all">{cliente.correo}</dd>
              </div>
            ) : null}
            {cliente.razonSocial ? (
              <div>
                <dt className="text-[var(--sec)]">Razón social</dt>
                <dd>{cliente.razonSocial}</dd>
              </div>
            ) : null}
            {cliente.notas ? (
              <div className="sm:col-span-2">
                <dt className="text-[var(--sec)]">Notas</dt>
                <dd>{cliente.notas}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </div>

      {/* Cuentas fiadas pendientes */}
      <div className="flex flex-col gap-2 p-3.5">
        <h3 className="etiqueta text-[var(--sec)]">Cuentas fiadas pendientes ({cuentasPendientes.length})</h3>
        {cuentasPendientes.length === 0 ? (
          <p className="text-xs text-[var(--sec)]">Sin cuentas fiadas pendientes.</p>
        ) : (
          <ul className="divide-y divide-[var(--lin)] border-t border-[var(--lin)]">
            {cuentasPendientes.map((c) => (
              <li
                key={c.id}
                className="flex min-h-[46px] flex-wrap items-center justify-between gap-2 py-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    Cuenta N.º {c.numero}
                    {c.mesa ? <span className="font-normal text-[var(--sec)]"> · {c.mesa}</span> : null}
                  </p>
                  <p className="text-xs text-[var(--sec)]">
                    {formatoFechaHora(c.cerradaEn ?? c.abiertaEn)} · Total {formatoBs(c.total)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="cifras-md text-[var(--excedida)]">{formatoBs(c.saldo)}</span>
                  {puedeCobrar ? (
                    <Boton
                      variante="secundario"
                      className="!px-3"
                      onClick={() => onCobrar(c.id)}
                      aria-label={`Abonar cuenta N.º ${c.numero}`}
                    >
                      Abonar
                    </Boton>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Historial de consumo */}
      <div className="flex flex-col gap-2 p-3.5">
        <h3 className="etiqueta text-[var(--sec)]">Historial ({historial.length})</h3>
        {historial.length === 0 ? (
          <p className="text-xs text-[var(--sec)]">Todavía no tiene cuentas registradas.</p>
        ) : (
          <ul className="divide-y divide-[var(--lin)] border-t border-[var(--lin)]">
            {historial.map((c) => (
              <li key={c.id} className="flex flex-col gap-0.5 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">
                    N.º {c.numero}
                    {c.mesa ? <span className="font-normal text-[var(--sec)]"> · {c.mesa}</span> : null}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="cifras-sm">{formatoBs(c.total)}</span>
                    <Chip
                      estado={c.estado === 'CREDITO' ? 'excedida' : c.estado === 'ABIERTA' ? 'ocupada' : 'libre'}
                      texto={c.estado === 'CREDITO' ? 'FIADA' : c.estado}
                    />
                  </div>
                </div>
                <p className="truncate text-xs text-[var(--sec)]">
                  {formatoFechaHora(c.abiertaEn)}
                  {c.items.length > 0 ? ` · ${c.items.map((i) => `${i.cantidad}× ${i.descripcion}`).join(', ')}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
