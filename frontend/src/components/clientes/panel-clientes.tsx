'use client';

import { useDeferredValue, useState } from 'react';
import type { ClienteDetalle, EstadoCuentaCliente } from '@taco/shared';
import { DialogoCliente } from '@/components/clientes/dialogo-cliente';
import { DialogoCobrarFiado } from '@/components/clientes/dialogo-cobrar-fiado';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { Chip } from '@/components/ui/chip';
import { avisar, confirmar } from '@/components/ui/dialogo';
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
};

type DialogoActivo =
  | { tipo: 'crear' }
  | { tipo: 'editar'; cliente: ClienteDetalle }
  | { tipo: 'cobrar'; estadoCuenta: EstadoCuentaCliente; cuentaId?: string | null };

const ETIQUETA_TIPO: Record<ClienteDetalle['tipo'], string> = {
  PERSONA: 'Persona',
  GRUPO: 'Grupo',
  EMPRESA: 'Empresa',
};

export function PanelClientes({ puedeEditar, puedeCobrar }: Props) {
  const invalidar = useInvalidarClientesYReservas();
  const [busqueda, setBusqueda] = useState('');
  const buscar = useDeferredValue(busqueda.trim());
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState<DialogoActivo | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const lista = useClientes(buscar, true);
  const clientes = lista.data ?? [];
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
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-md">
          <CampoTexto
            etiqueta="Buscar por nombre, teléfono o CI/NIT"
            valor={busqueda}
            onCambio={setBusqueda}
            autoComplete="off"
          />
        </div>
        {puedeEditar ? (
          <Boton variante="primario" onClick={() => setDialogo({ tipo: 'crear' })}>
            Nuevo cliente
          </Boton>
        ) : null}
      </div>

      {lista.isError ? (
        <div className="flex flex-col items-center gap-3 border border-[var(--lin)] bg-[var(--sup)] p-8 text-center" role="alert">
          <p className="text-sm text-[var(--sec)]">{lista.error.message}</p>
          <Boton variante="primario" onClick={() => void lista.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Lista de clientes */}
          <section
            className="flex min-w-0 flex-col border border-[var(--lin)] bg-[var(--sup)] lg:col-span-5"
            aria-label="Lista de clientes"
          >
            <header className="flex items-center justify-between border-b border-[var(--lin)] px-4 py-3">
              <h2 className="etiqueta text-[var(--sec)]">Clientes ({clientes.length})</h2>
            </header>

            {lista.isPending ? (
              <div className="flex flex-col gap-2 p-4" aria-busy="true">
                <div className="h-14 animate-pulse bg-[var(--ele)]" />
                <div className="h-14 animate-pulse bg-[var(--ele)]" />
                <div className="h-14 animate-pulse bg-[var(--ele)]" />
              </div>
            ) : clientes.length === 0 ? (
              <p className="p-6 text-center text-sm text-[var(--sec)]">
                {buscar ? 'Ningún cliente coincide con la búsqueda.' : 'Todavía no hay clientes registrados.'}
              </p>
            ) : (
              <ul className="max-h-[65dvh] overflow-y-auto divide-y divide-[var(--lin)]">
                {clientes.map((c) => {
                  const activo = c.id === clienteActivoId;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setSeleccionadoId(c.id)}
                        aria-current={activo ? 'true' : undefined}
                        className={[
                          'flex min-h-[56px] w-full flex-col gap-1 px-4 py-3 text-left',
                          activo ? 'bg-[var(--ele)]' : 'bg-transparent',
                        ].join(' ')}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{c.nombre}</span>
                          {c.saldoPendiente > 0 ? (
                            <Chip estado="excedida" texto={`Debe ${formatoBs(c.saldoPendiente)}`} />
                          ) : c.limiteCredito > 0 ? (
                            <Chip estado="libre" texto="Al día" />
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--sec)]">
                          <span>{ETIQUETA_TIPO[c.tipo]}</span>
                          {c.telefono ? <span>Tel. {c.telefono}</span> : null}
                          {c.documento ? (
                            <span>
                              {c.tipoDocumento ?? 'Doc.'} {c.documento}
                            </span>
                          ) : null}
                          <span>Límite {formatoBs(c.limiteCredito)}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Ficha y estado de cuenta */}
          <section
            className="flex min-w-0 flex-col border border-[var(--lin)] bg-[var(--sup)] lg:col-span-7"
            aria-label="Ficha y estado de cuenta"
          >
            {!clienteActivoId ? (
              <p className="p-8 text-center text-sm text-[var(--sec)]">
                Selecciona un cliente para ver su ficha y estado de cuenta.
              </p>
            ) : detalle.isPending ? (
              <div className="flex flex-col gap-3 p-5" aria-busy="true">
                <div className="h-8 w-48 animate-pulse bg-[var(--ele)]" />
                <div className="h-24 animate-pulse bg-[var(--ele)]" />
                <div className="h-32 animate-pulse bg-[var(--ele)]" />
              </div>
            ) : detalle.isError ? (
              <div className="flex flex-col items-center gap-3 p-8 text-center" role="alert">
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
      <div className="flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="etiqueta text-[var(--sec)]">{ETIQUETA_TIPO[cliente.tipo]}</p>
            <h2 className="titulo-lg mt-0.5 break-words">{cliente.nombre}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {puedeCobrar && saldoTotal > 0 ? (
              <Boton variante="acento" onClick={() => onCobrar(null)}>
                Cobrar fiado
              </Boton>
            ) : null}
            {puedeEditar ? (
              <>
                <Boton variante="secundario" onClick={onEditar} aria-label={`Editar ${cliente.nombre}`}>
                  Editar
                </Boton>
                <Boton variante="fantasma" onClick={onEliminar} disabled={eliminando}>
                  Eliminar
                </Boton>
              </>
            ) : null}
          </div>
        </div>

        {/* Resumen de crédito */}
        <dl className="grid grid-cols-1 gap-3 border border-[var(--lin)] bg-[var(--ele)] p-3 sm:grid-cols-3">
          <div>
            <dt className="etiqueta text-[var(--sec)]">Saldo fiado</dt>
            <dd className="cifras-md mt-1">{formatoBs(saldoTotal)}</dd>
          </div>
          <div>
            <dt className="etiqueta text-[var(--sec)]">Límite de crédito</dt>
            <dd className="cifras-md mt-1">{formatoBs(cliente.limiteCredito)}</dd>
          </div>
          <div>
            <dt className="etiqueta text-[var(--sec)]">Disponible</dt>
            <dd className="cifras-md mt-1">{formatoBs(disponible)}</dd>
          </div>
        </dl>

        {/* Datos de contacto y facturación */}
        <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--sec)]">Teléfono</dt>
            <dd>{cliente.telefono ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--sec)]">Correo</dt>
            <dd className="break-all">{cliente.correo ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--sec)]">Documento</dt>
            <dd>{cliente.documento ? `${cliente.tipoDocumento ?? ''} ${cliente.documento}`.trim() : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--sec)]">Razón social</dt>
            <dd>{cliente.razonSocial ?? '—'}</dd>
          </div>
          {cliente.notas ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-[var(--sec)]">Notas</dt>
              <dd>{cliente.notas}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      {/* Cuentas fiadas pendientes */}
      <div className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="etiqueta text-[var(--sec)]">Cuentas fiadas pendientes ({cuentasPendientes.length})</h3>
        </div>
        {cuentasPendientes.length === 0 ? (
          <p className="text-sm text-[var(--sec)]">Este cliente no tiene cuentas fiadas pendientes.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {cuentasPendientes.map((c) => (
              <li
                key={c.id}
                className="flex flex-col gap-2 border border-[var(--lin)] bg-[var(--bg)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    Cuenta N.º {c.numero}
                    {c.mesa ? <span className="font-normal text-[var(--sec)]"> · {c.mesa}</span> : null}
                  </p>
                  <p className="text-xs text-[var(--sec)]">
                    {formatoFechaHora(c.cerradaEn ?? c.abiertaEn)} · Total {formatoBs(c.total)} · Pagado{' '}
                    {formatoBs(c.totalPagado)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="cifras-md">{formatoBs(c.saldo)}</span>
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
      <div className="flex flex-col gap-3 p-5">
        <h3 className="etiqueta text-[var(--sec)]">Historial de consumo ({historial.length})</h3>
        {historial.length === 0 ? (
          <p className="text-sm text-[var(--sec)]">Todavía no tiene cuentas registradas.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {historial.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 border border-[var(--lin)] bg-[var(--bg)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    Cuenta N.º {c.numero}
                    {c.mesa ? <span className="font-normal text-[var(--sec)]"> · {c.mesa}</span> : null}
                  </span>
                  <div className="flex items-center gap-2">
                    <Chip
                      estado={c.estado === 'CREDITO' ? 'excedida' : c.estado === 'ABIERTA' ? 'ocupada' : 'libre'}
                      texto={c.estado === 'CREDITO' ? 'FIADA' : c.estado}
                    />
                    <span className="cifras-sm">{formatoBs(c.total)}</span>
                  </div>
                </div>
                <p className="text-xs text-[var(--sec)]">{formatoFechaHora(c.abiertaEn)}</p>
                {c.items.length > 0 ? (
                  <p className="text-xs text-[var(--sec)]">
                    {c.items.map((i) => `${i.cantidad}× ${i.descripcion}`).join(' · ')}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
