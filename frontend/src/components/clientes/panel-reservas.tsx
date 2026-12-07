'use client';

import { useId, useMemo, useState } from 'react';
import type { EstadoReservaApi, MesaAgendaReserva, ReservaDetalle } from '@taco/shared';
import { DialogoReserva } from '@/components/clientes/dialogo-reserva';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { Chip, type EstadoMesa } from '@/components/ui/chip';
import { avisar, confirmar } from '@/components/ui/dialogo';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { useInvalidarClientesYReservas, useReservasDia } from '@/hooks/use-clientes';
import {
  actualizarReserva,
  cancelarReserva,
  marcarNoShowReserva,
} from '@/services/reservas.service';
import {
  desplazarFechaIso,
  fechaHoyLocal,
  formatoFechaLarga,
  formatoHora,
} from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

type Props = {
  puedeVerClientes: boolean;
};

type DialogoActivo =
  | { tipo: 'crear'; mesaId?: string | null }
  | { tipo: 'editar'; reserva: ReservaDetalle };

const ESTILO_ESTADO: Record<EstadoReservaApi, { chip: EstadoMesa; texto: string }> = {
  PENDIENTE: { chip: 'excedida', texto: 'PENDIENTE' },
  CONFIRMADA: { chip: 'reservada', texto: 'CONFIRMADA' },
  CUMPLIDA: { chip: 'libre', texto: 'CUMPLIDA' },
  CANCELADA: { chip: 'ocupada', texto: 'CANCELADA' },
  NO_ASISTIO: { chip: 'pausada', texto: 'NO ASISTIÓ' },
};

export function PanelReservas({ puedeVerClientes }: Props) {
  const invalidar = useInvalidarClientesYReservas();
  const idFecha = useId();
  const hoy = fechaHoyLocal();

  const [fecha, setFecha] = useState(hoy);
  const [mesaFiltro, setMesaFiltro] = useState<string>('todas');
  const [soloVigentes, setSoloVigentes] = useState(false);
  const [dialogo, setDialogo] = useState<DialogoActivo | null>(null);
  const [ocupadaId, setOcupadaId] = useState<string | null>(null);

  const consulta = useReservasDia(fecha, true);
  const mesas = useMemo(() => consulta.data?.mesas ?? [], [consulta.data?.mesas]);
  const reservas = useMemo(() => consulta.data?.reservas ?? [], [consulta.data?.reservas]);

  const reservasFiltradas = useMemo(() => {
    return reservas.filter((r) => {
      if (mesaFiltro !== 'todas' && r.mesa.id !== mesaFiltro) return false;
      if (soloVigentes && r.estado !== 'PENDIENTE' && r.estado !== 'CONFIRMADA') return false;
      return true;
    });
  }, [reservas, mesaFiltro, soloVigentes]);

  /** Agrupación por mesa para ver la agenda del día mesa por mesa y hora por hora. */
  const agendaPorMesa = useMemo(() => {
    const mapa = new Map<string, { mesa: MesaAgendaReserva; items: ReservaDetalle[] }>();
    const mesasVisibles = mesaFiltro === 'todas' ? mesas : mesas.filter((m) => m.id === mesaFiltro);
    for (const mesa of mesasVisibles) {
      if (mesa.estadoFisico === 'ACTIVA') {
        mapa.set(mesa.id, { mesa, items: [] });
      }
    }
    for (const r of reservasFiltradas) {
      const grupo = mapa.get(r.mesa.id);
      if (grupo) {
        grupo.items.push(r);
      } else {
        mapa.set(r.mesa.id, {
          mesa: {
            id: r.mesa.id,
            codigo: r.mesa.codigo,
            nombre: r.mesa.nombre,
            zona: r.mesa.zona,
            cobraTiempo: r.mesa.cobraTiempo,
            estadoFisico: 'ACTIVA',
          },
          items: [r],
        });
      }
    }
    return [...mapa.values()];
  }, [mesas, reservasFiltradas, mesaFiltro]);

  const confirmarLlegadaEstado = async (reserva: ReservaDetalle) => {
    setOcupadaId(reserva.id);
    try {
      await actualizarReserva(reserva.id, { estado: 'CONFIRMADA' });
      invalidar();
    } catch (err) {
      await avisar({
        titulo: 'No se pudo confirmar',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setOcupadaId(null);
    }
  };

  const alCancelar = async (reserva: ReservaDetalle) => {
    const ok = await confirmar({
      titulo: `Cancelar reserva de ${reserva.nombreContacto}`,
      mensaje: `Se liberará ${reserva.mesa.nombre} de ${formatoHora(reserva.iniciaEn)} a ${formatoHora(reserva.terminaEn)}.`,
      confirmarTexto: 'Cancelar reserva',
      cancelarTexto: 'Volver',
    });
    if (!ok) return;

    setOcupadaId(reserva.id);
    try {
      await cancelarReserva(reserva.id);
      invalidar();
    } catch (err) {
      await avisar({
        titulo: 'No se pudo cancelar',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setOcupadaId(null);
    }
  };

  const alMarcarNoShow = async (reserva: ReservaDetalle) => {
    const ok = await confirmar({
      titulo: `Marcar no asistió`,
      mensaje: `La reserva de ${reserva.nombreContacto} en ${reserva.mesa.nombre} quedará marcada como No asistió y el horario se liberará.`,
      confirmarTexto: 'Confirmar',
      cancelarTexto: 'Volver',
    });
    if (!ok) return;

    setOcupadaId(reserva.id);
    try {
      await marcarNoShowReserva(reserva.id);
      invalidar();
    } catch (err) {
      await avisar({
        titulo: 'No se pudo actualizar',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setOcupadaId(null);
    }
  };

  const vigentesCount = reservas.filter((r) => r.estado === 'PENDIENTE' || r.estado === 'CONFIRMADA').length;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {/* Barra compacta de fecha y filtros */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-2.5">
        <FilaDesplazable etiqueta="Navegación de fecha" fondo="superficie">
          <div className="flex flex-nowrap items-center gap-1.5" role="group" aria-label="Navegación de fecha">
            <Boton
              variante="secundario"
              className="shrink-0 whitespace-nowrap !px-3"
              onClick={() => setFecha((f) => desplazarFechaIso(f, -1))}
            >
              Anterior
            </Boton>
            <input
              id={idFecha}
              type="date"
              aria-label="Fecha de agenda"
              value={fecha}
              onChange={(e) => {
                if (e.target.value) setFecha(e.target.value);
              }}
              className="min-h-[var(--control-h)] w-auto shrink-0 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]"
            />
            <Boton
              variante="secundario"
              className="shrink-0 whitespace-nowrap !px-3"
              onClick={() => setFecha(hoy)}
            >
              Hoy
            </Boton>
            <Boton
              variante="secundario"
              className="shrink-0 whitespace-nowrap !px-3"
              onClick={() => setFecha((f) => desplazarFechaIso(f, 1))}
            >
              Siguiente
            </Boton>
          </div>
        </FilaDesplazable>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
          <FilaDesplazable etiqueta="Filtros de reservas" fondo="superficie">
            <div className="flex flex-nowrap items-center gap-1.5" role="group" aria-label="Filtros de reservas">
              <select
                aria-label="Filtrar por mesa"
                value={mesaFiltro}
                onChange={(e) => setMesaFiltro(e.target.value)}
                className="min-h-[var(--control-h)] shrink-0 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]"
              >
                <option value="todas">Todas las mesas</option>
                {mesas
                  .filter((m) => m.estadoFisico === 'ACTIVA')
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
              </select>

              <button
                type="button"
                aria-pressed={soloVigentes}
                onClick={() => setSoloVigentes((v) => !v)}
                className={[
                  'min-h-[var(--control-h)] shrink-0 whitespace-nowrap rounded-sm border border-[var(--linf)] px-3 text-sm font-semibold',
                  soloVigentes ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                ].join(' ')}
              >
                Solo vigentes
              </button>
            </div>
          </FilaDesplazable>

          <Boton
            variante="primario"
            className="shrink-0 !px-4"
            disabled={mesas.filter((m) => m.estadoFisico === 'ACTIVA').length === 0}
            onClick={() => setDialogo({ tipo: 'crear', mesaId: mesaFiltro !== 'todas' ? mesaFiltro : null })}
          >
            Nueva reserva
          </Boton>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold capitalize">{formatoFechaLarga(fecha)}</p>
        <p className="text-xs text-[var(--sec)]">
          {reservas.length} {reservas.length === 1 ? 'reserva' : 'reservas'} en el día · {vigentesCount} vigentes
        </p>
      </div>

      {consulta.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-4 text-center" role="alert">
          <p className="text-sm text-[var(--sec)]">{consulta.error.message}</p>
          <Boton variante="primario" onClick={() => void consulta.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : consulta.isPending ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2" aria-busy="true">
          <div className="h-24 animate-pulse rounded-md bg-[var(--ele)]" />
          <div className="h-24 animate-pulse rounded-md bg-[var(--ele)]" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Vista cronológica densa */}
          {reservasFiltradas.length === 0 ? (
            <div className="rounded-md border border-[var(--lin)] bg-[var(--sup)] p-4 text-center text-sm text-[var(--sec)]">
              No hay reservas para este día con el filtro actual.
            </div>
          ) : (
            <section
              className="divide-y divide-[var(--lin)] overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--sup)]"
              aria-label="Reservas del día por horario"
            >
              {reservasFiltradas.map((r) => {
                const vigente = r.estado === 'PENDIENTE' || r.estado === 'CONFIRMADA';
                const est = ESTILO_ESTADO[r.estado];
                const bloqueado = ocupadaId === r.id;

                return (
                  <article
                    key={r.id}
                    className="flex min-h-[48px] flex-col gap-2 px-3 py-2 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="cifras-md shrink-0">
                        {formatoHora(r.iniciaEn)}–{formatoHora(r.terminaEn)}
                      </span>
                      <span className="text-sm font-semibold">{r.mesa.nombre}</span>
                      <Chip estado={est.chip} texto={est.texto} />
                      <span className="text-sm">
                        <strong>{r.nombreContacto}</strong>
                        {r.telefonoContacto ? <span className="text-xs text-[var(--sec)]"> · {r.telefonoContacto}</span> : null}
                        {r.personas ? <span className="text-xs text-[var(--sec)]"> · {r.personas} pers.</span> : null}
                        {r.montoSena > 0 ? (
                          <span className="text-xs text-[var(--sec)]"> · Seña {formatoBs(r.montoSena)}</span>
                        ) : null}
                      </span>
                      {r.notas ? <span className="text-xs text-[var(--sec)]">— {r.notas}</span> : null}
                    </div>

                    {vigente ? (
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {r.estado === 'PENDIENTE' ? (
                          <Boton
                            variante="primario"
                            className="!px-3"
                            disabled={bloqueado}
                            onClick={() => void confirmarLlegadaEstado(r)}
                            aria-label={`Confirmar llegada de ${r.nombreContacto}`}
                          >
                            Confirmar
                          </Boton>
                        ) : null}
                        <BotonIcono
                          icono="lapiz"
                          etiqueta={`Editar reserva de ${r.nombreContacto}`}
                          disabled={bloqueado}
                          onClick={() => setDialogo({ tipo: 'editar', reserva: r })}
                        />
                        <Boton
                          variante="fantasma"
                          className="!px-2.5"
                          disabled={bloqueado}
                          onClick={() => void alMarcarNoShow(r)}
                          aria-label={`Marcar no asistió: ${r.nombreContacto}`}
                        >
                          No asistió
                        </Boton>
                        <BotonIcono
                          icono="cancelar"
                          peligro
                          etiqueta={`Cancelar reserva de ${r.nombreContacto}`}
                          disabled={bloqueado}
                          onClick={() => void alCancelar(r)}
                        />
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </section>
          )}

          {/* Agenda por mesa más compacta */}
          <section className="flex flex-col gap-2" aria-label="Agenda por mesa">
            <div className="flex items-center gap-3">
              <h2 className="etiqueta shrink-0 text-[var(--sec)]">Disponibilidad por mesa</h2>
              <div className="h-px flex-1 bg-[var(--lin)]" aria-hidden />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {agendaPorMesa.map(({ mesa, items }) => (
                <div
                  key={mesa.id}
                  className="flex flex-col justify-between gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{mesa.nombre}</p>
                        {mesa.zona ? <p className="truncate text-xs text-[var(--sec)]">{mesa.zona}</p> : null}
                      </div>
                      <Boton
                        variante="secundario"
                        className="!px-3"
                        onClick={() => setDialogo({ tipo: 'crear', mesaId: mesa.id })}
                        aria-label={`Reservar ${mesa.nombre}`}
                      >
                        Reservar
                      </Boton>
                    </div>

                    {items.length === 0 ? (
                      <p className="text-xs text-[var(--sec)]">Libre todo el día.</p>
                    ) : (
                      <ul className="flex flex-col gap-1">
                        {items.map((r) => (
                          <li
                            key={r.id}
                            className="flex items-center justify-between gap-1.5 rounded-sm border border-[var(--lin)] bg-[var(--bg)] px-2 py-1 text-xs"
                          >
                            <span className="cifras-sm shrink-0">
                              {formatoHora(r.iniciaEn)}–{formatoHora(r.terminaEn)}
                            </span>
                            <span className="truncate font-semibold">{r.nombreContacto}</span>
                            <span className="shrink-0 text-xs text-[var(--sec)]">{ESTILO_ESTADO[r.estado].texto}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {dialogo?.tipo === 'crear' ? (
        <DialogoReserva
          key={`crear-${fecha}-${dialogo.mesaId ?? 'auto'}`}
          reserva={null}
          fechaPorDefecto={fecha}
          mesaPorDefectoId={dialogo.mesaId}
          mesas={mesas}
          puedeVerClientes={puedeVerClientes}
          onCerrar={() => setDialogo(null)}
          onGuardada={() => setDialogo(null)}
        />
      ) : null}

      {dialogo?.tipo === 'editar' ? (
        <DialogoReserva
          key={dialogo.reserva.id}
          reserva={dialogo.reserva}
          fechaPorDefecto={fecha}
          mesas={mesas}
          puedeVerClientes={puedeVerClientes}
          onCerrar={() => setDialogo(null)}
          onGuardada={() => setDialogo(null)}
        />
      ) : null}
    </div>
  );
}
