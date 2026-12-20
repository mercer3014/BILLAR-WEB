'use client';

import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import {
  tienePermiso,
  type CodigoPermiso,
  type PagoPorVerificar,
  type ResultadoCobro,
  type TicketCobro,
  type TicketReciente,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { DialogoCobrado } from '@/components/salon/dialogo-cobrado';
import { DialogoCobrar } from '@/components/salon/dialogo-cobrar';
import { DialogoMotivo } from '@/components/salon/dialogo-motivo';
import { ImpresionTicket, PapelTicket } from '@/components/salon/ticket-cobro';
import { Boton } from '@/components/ui/boton';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { CLAVE_COBROS, useInvalidarOperacion } from '@/hooks/use-cuenta';
import {
  confirmarPago,
  obtenerPagosPendientes,
  obtenerPorCobrar,
  obtenerTicketsRecientes,
  rechazarPago,
  reimprimirTicket,
} from '@/services/cuentas.service';
import { formatoFechaHoraCorta } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

type EnCobro = { cuentaId: string; nombre: string };

const mensajeDe = (err: unknown) => (err instanceof Error ? err.message : 'Intenta de nuevo.');

/** Pagos por verificar, cuentas que quedaron con saldo y tickets para reimprimir. */
export function PanelCobros() {
  const { usuario } = useSesion();
  const puede = (codigo: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo);
  const verifica = puede('caja.confirmar_qr');
  const cobra = puede('cuentas.cobrar');
  const reimprime = puede('comprobantes.reimprimir');
  const invalidar = useInvalidarOperacion();

  const pendientes = useQuery({
    queryKey: [...CLAVE_COBROS, 'pendientes'],
    queryFn: obtenerPagosPendientes,
    enabled: verifica,
    staleTime: 0,
  });
  const porCobrar = useQuery({
    queryKey: [...CLAVE_COBROS, 'por-cobrar'],
    queryFn: obtenerPorCobrar,
    enabled: cobra,
    staleTime: 0,
  });
  const tickets = useQuery({
    queryKey: [...CLAVE_COBROS, 'tickets'],
    queryFn: obtenerTicketsRecientes,
    enabled: reimprime,
    staleTime: 0,
  });

  const [rechazando, setRechazando] = useState<PagoPorVerificar | null>(null);
  const [cobrando, setCobrando] = useState<EnCobro | null>(null);
  const [cobrado, setCobrado] = useState<{ nombre: string; resultado: ResultadoCobro } | null>(null);
  const [copia, setCopia] = useState<TicketCobro | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const confirmarUno = async (pago: PagoPorVerificar) => {
    const seguro = await confirmar({
      titulo: '¿Confirmar el pago?',
      mensaje: `${pago.metodo} de ${formatoBs(pago.monto)}${
        pago.referencia ? `, referencia ${pago.referencia}` : ''
      }. Confírmalo solo si el dinero ya está en la cuenta del banco.`,
      confirmarTexto: 'Confirmar pago',
    });
    if (!seguro) return;
    setOcupado(pago.id);
    try {
      await confirmarPago(pago.id);
    } catch (err) {
      await avisar({ titulo: 'No se confirmó', mensaje: mensajeDe(err) });
    } finally {
      invalidar();
      setOcupado(null);
    }
  };

  const rechazarUno = async (pago: PagoPorVerificar, motivo: string) => {
    const r = await rechazarPago(pago.id, { motivo }).finally(invalidar);
    setRechazando(null);
    const nombre = `cuenta N.º ${r.cuentaNumero}`;
    if (r.estadoCuenta !== 'ABIERTA' || !cobra) {
      await avisar({
        titulo: 'Pago rechazado',
        mensaje: `La ${nombre} vuelve a tener ${formatoBs(r.saldo)} por pagar.`,
      });
      return;
    }
    const ahora = await confirmar({
      titulo: 'Pago rechazado',
      mensaje: `La ${nombre} quedó abierta con ${formatoBs(r.saldo)} por cobrar. ¿Cobrar ahora con otro método?`,
      confirmarTexto: 'Cobrar ahora',
      cancelarTexto: 'Después',
    });
    if (ahora) setCobrando({ cuentaId: r.cuentaId, nombre });
  };

  const reimprimir = async (ticket: TicketReciente) => {
    setOcupado(ticket.cuentaId);
    try {
      setCopia(await reimprimirTicket(ticket.cuentaId));
    } catch (err) {
      await avisar({ titulo: 'No se pudo imprimir', mensaje: mensajeDe(err) });
    } finally {
      invalidar();
      setOcupado(null);
    }
  };

  const error = pendientes.error ?? porCobrar.error ?? tickets.error;

  return (
    <div className="mx-auto flex w-full max-w-[88rem] flex-col gap-3">
      <h2 className="sr-only">Cobros</h2>
      {error ? (
        <p className="text-sm text-[var(--ocupada)]" role="alert">
          {error.message}
        </p>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {porCobrar.data?.length ? (
          <Seccion titulo="Cuentas por cobrar">
            {porCobrar.data.map((c) => (
              <Fila
                key={c.id}
                principal={`Cuenta N.º ${c.numero}${c.mesa ? ` · ${c.mesa}` : ''}`}
                detalle={c.nota ?? `Abierta ${formatoFechaHoraCorta(c.abiertaEn)}`}
                monto={c.saldo}
              >
                <Boton
                  variante="primario"
                  className="!px-3"
                  aria-label={`Cobrar la cuenta N.º ${c.numero}`}
                  onClick={() => setCobrando({ cuentaId: c.id, nombre: `cuenta N.º ${c.numero}` })}
                >
                  Cobrar
                </Boton>
              </Fila>
            ))}
          </Seccion>
        ) : null}

        {pendientes.data?.length ? (
          <Seccion titulo="Pagos por verificar">
            {pendientes.data.map((p) => (
              <Fila
                key={p.id}
                principal={`${p.metodo} · ${p.mesa ?? 'Sin mesa'} · cuenta N.º ${p.cuentaNumero}`}
                detalle={`${formatoFechaHoraCorta(p.fecha)} · turno N.º ${p.turnoNumero} · ${p.registradoPor}${
                  p.referencia ? ` · Ref. ${p.referencia}` : ''
                }`}
                monto={p.monto}
              >
                <Boton
                  className="!px-3"
                  aria-label={`Rechazar el pago de ${formatoBs(p.monto)} de la cuenta N.º ${p.cuentaNumero}`}
                  disabled={ocupado === p.id}
                  onClick={() => setRechazando(p)}
                >
                  Rechazar
                </Boton>
                <Boton
                  variante="primario"
                  className="!px-3"
                  aria-label={`Confirmar el pago de ${formatoBs(p.monto)} de la cuenta N.º ${p.cuentaNumero}`}
                  disabled={ocupado === p.id}
                  onClick={() => void confirmarUno(p)}
                >
                  Confirmar
                </Boton>
              </Fila>
            ))}
          </Seccion>
        ) : null}

        {reimprime ? (
          <Seccion titulo="Tickets recientes">
            {tickets.data?.length ? (
              tickets.data.map((t) => (
                <Fila
                  key={t.numero}
                  principal={`Ticket N.º ${t.numero}${t.mesa ? ` · ${t.mesa}` : ''}`}
                  detalle={`Cuenta N.º ${t.cuentaNumero} · ${formatoFechaHoraCorta(t.emitidoEn)} · impreso ${t.vecesImpreso} ${
                    t.vecesImpreso === 1 ? 'vez' : 'veces'
                  }`}
                  monto={t.total}
                >
                  <Boton
                    className="!px-3"
                    aria-label={`Imprimir una copia del ticket N.º ${t.numero}`}
                    disabled={ocupado === t.cuentaId}
                    onClick={() => void reimprimir(t)}
                  >
                    {t.vecesImpreso === 0 ? 'Imprimir' : 'Reimprimir'}
                  </Boton>
                </Fila>
              ))
            ) : (
              <li className="px-3 py-3 text-sm text-[var(--sec)]">
                {tickets.isPending ? 'Cargando…' : 'Todavía no hay tickets.'}
              </li>
            )}
          </Seccion>
        ) : null}
      </div>

      {rechazando ? (
        <DialogoMotivo
          titulo="¿Rechazar el pago?"
          mensaje={`${rechazando.metodo} de ${formatoBs(rechazando.monto)}, cuenta N.º ${
            rechazando.cuentaNumero
          }. La cuenta vuelve a quedar con ese saldo.`}
          textoConfirmar="Rechazar pago"
          tituloError="No se rechazó"
          onConfirmar={(motivo) => rechazarUno(rechazando, motivo)}
          onCerrar={() => setRechazando(null)}
        />
      ) : null}
      {cobrando ? (
        <DialogoCobrar
          key={cobrando.cuentaId}
          cuentaId={cobrando.cuentaId}
          nombreMesa={cobrando.nombre}
          onCerrar={() => setCobrando(null)}
          onCobrado={(resultado) => {
            setCobrado({ nombre: cobrando.nombre, resultado });
            setCobrando(null);
          }}
        />
      ) : null}
      {cobrado ? (
        <DialogoCobrado
          titulo={`${cobrado.nombre.replace(/^c/, 'C')} ${cobrado.resultado.fiado ? 'fiada' : 'cobrada'}`}
          resultado={cobrado.resultado}
          onCerrar={() => setCobrado(null)}
        />
      ) : null}
      {copia ? (
        <>
          <Dialogo
            abierto
            titulo={`Ticket N.º ${copia.numero}`}
            // Cada copia en papel se pide desde la lista, para que quede contada
            mensaje="Se abrió el diálogo de impresión del navegador."
            onCerrar={() => setCopia(null)}
            acciones={
              <Boton variante="primario" onClick={() => setCopia(null)}>
                Cerrar
              </Boton>
            }
          >
            <div className="flex justify-center">
              <PapelTicket ticket={copia} />
            </div>
          </Dialogo>
          <ImpresionTicket ticket={copia} />
        </>
      ) : null}
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)]" aria-label={titulo}>
      <h3 className="etiqueta texto-secundario border-b border-[var(--lin)] px-3 py-2">{titulo}</h3>
      <ul className="max-h-[20rem] divide-y divide-[var(--lin)] overflow-y-auto">{children}</ul>
    </section>
  );
}

function Fila({
  principal,
  detalle,
  monto,
  children,
}: {
  principal: string;
  detalle: string;
  monto: number;
  children: ReactNode;
}) {
  return (
    <li className="flex min-h-[46px] flex-wrap items-center justify-between gap-2 px-3 py-2">
      <span className="min-w-0 flex-1 basis-40 text-sm">
        <b>{principal}</b>
        <span className="block break-words text-xs text-[var(--sec)]">{detalle}</span>
      </span>
      <span className="cifras-md shrink-0 tabular-nums">{formatoBs(monto)}</span>
      <span className="flex flex-wrap justify-end gap-1.5">{children}</span>
    </li>
  );
}
