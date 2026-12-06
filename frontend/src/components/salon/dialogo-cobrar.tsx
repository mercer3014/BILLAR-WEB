'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  limiteDescuento,
  tienePermiso,
  type ClienteCredito,
  type CobrarCuenta,
  type CodigoPermiso,
  type ResultadoCobro,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { BuscadorCliente } from '@/components/salon/buscador-cliente';
import { DialogoDescuento } from '@/components/salon/dialogo-descuento';
import { DialogoMotivo } from '@/components/salon/dialogo-motivo';
import { BotonesMetodo, LineaPago } from '@/components/salon/linea-pago';
import { Boton } from '@/components/ui/boton';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useCuenta, useInvalidarOperacion, useMetodosPago } from '@/hooks/use-cuenta';
import { ErrorApiCliente } from '@/services/api';
import { anularCuenta, cobrarCuenta } from '@/services/cuentas.service';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { BloqueDetalleTiempo } from '@/components/salon/bloque-detalle-tiempo';
import type { PartidaEnCurso } from '@taco/shared';
import { formatoBs } from '@/utils/formato';
import { calcularPagos, pagoVacio, type PagoEditado } from '@/utils/pagos-cobro';

const ID_FORMULARIO = 'formulario-cobrar';
const MAX_PAGOS = 10;
const BILLETES = [10, 20, 50, 100, 200];

type Props = {
  cuentaId: string;
  /** Mesa, o «cuenta N.º …» si ya no está en ninguna */
  nombreMesa: string;
  partida?: PartidaEnCurso | null;
  desfaseMs?: number;
  onCerrar: () => void;
  onCobrado: (resultado: ResultadoCobro) => void;
  /** Solo si quien lo abrió puede haber desaparecido; si no, el foco vuelve solo */
  alDevolverFoco?: () => void;
};

type DialogoInterno = { tipo: 'descuento'; item: { id: string; descripcion: string; subtotal: number } | null } | { tipo: 'anular' };

/**
 * Cobro de una cuenta (mesa o mostrador). Lo común va primero: total, forma de pago, lo que entrega
 * el cliente y el cambio. El pago con varios métodos y el fiado quedan detrás de enlaces.
 * Los importes vienen calculados del servidor.
 */
export function DialogoCobrar({
  cuentaId,
  nombreMesa,
  partida,
  desfaseMs = 0,
  onCerrar,
  onCobrado,
  alDevolverFoco,
}: Props) {
  const { usuario } = useSesion();
  const puede = (codigo: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo);
  const invalidar = useInvalidarOperacion();
  // El tiempo sigue corriendo mientras se cobra: se vuelve a pedir para no mostrar un total viejo
  const cuenta = useCuenta(cuentaId, { refetchInterval: 10_000 });
  const metodos = useMetodosPago();
  // Una clave por apertura del diálogo: reenviar el mismo intento no cobra dos veces
  const [clave] = useState(nuevaClaveIdempotencia);
  const [pagos, setPagos] = useState<PagoEditado[]>(() => [pagoVacio(0)]);
  const siguienteId = useRef(1);
  /** Pago con varios métodos (mixto): solo cambia la presentación, las reglas son las mismas */
  const [mixto, setMixto] = useState(false);
  const [fiar, setFiar] = useState(false);
  const [cliente, setCliente] = useState<ClienteCredito | null>(null);
  const [interno, setInterno] = useState<DialogoInterno | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [nit, setNit] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  /** Envío del que no hubo respuesta: no se sabe si se cobró, así que solo se puede repetir igual */
  const [sinRespuesta, setSinRespuesta] = useState<CobrarCuenta | null>(null);
  const enCurso = useRef(false);

  const detalle = cuenta.data;
  const abierta = detalle?.estado === 'ABIERTA';
  const disponibles = (metodos.data ?? []).filter((m) => m.disponibleAlCobrar);
  const total = detalle?.totales.saldo ?? 0;
  const calculo = calcularPagos(total, pagos, disponibles, fiar);
  const sinCredito = fiar && cliente !== null && calculo.falta > cliente.disponible;
  const listo =
    abierta &&
    (total === 0 ? !fiar : calculo.valido && (!fiar || (cliente !== null && !sinCredito)));
  const bloqueado = enviando || sinRespuesta !== null;
  const hayEfectivo = calculo.filas.some((f) => f.efectivo);
  const puedeAgregar = pagos.length < MAX_PAGOS && disponibles.some((m) => !m.afectaEfectivo || !hayEfectivo);
  const puedeAnular =
    puede('cuentas.anular') &&
    abierta &&
    !detalle.pagos.some((p) => p.estado === 'CONFIRMADO' || p.estado === 'PENDIENTE');
  const simple = !fiar && !mixto;
  const filaUnica = calculo.filas[0];

  const cambiarPago = (id: number, cambios: Partial<PagoEditado>) =>
    setPagos((lista) => lista.map((p) => (p.id === id ? { ...p, ...cambios } : p)));

  const agregarPago = () => {
    const otro = disponibles.find((m) => !m.afectaEfectivo && !calculo.filas.some((f) => f.metodo?.id === m.id));
    const metodo = !hayEfectivo && pagos.length === 0 ? disponibles.find((m) => m.afectaEfectivo) : undefined;
    const elegido = metodo ?? otro ?? disponibles.find((m) => !m.afectaEfectivo) ?? disponibles[0];
    const id = siguienteId.current++;
    setPagos((lista) => [...lista, { ...pagoVacio(id), metodoId: elegido?.id ?? null }]);
  };

  const alternarFiado = () => {
    setFiar(!fiar);
    setMixto(false);
    setCliente(null);
    // Al fiar, por defecto no se paga nada ahora
    setPagos(fiar ? [pagoVacio(siguienteId.current++)] : []);
  };

  const activarMixto = () => {
    setMixto(true);
    if (pagos.length < 2) agregarPago();
  };

  const volverASimple = () => {
    setMixto(false);
    setPagos((lista) => (lista[0] ? [lista[0]] : [pagoVacio(siguienteId.current++)]));
  };

  const armarSolicitud = (): CobrarCuenta => ({
    pagos:
      total === 0
        ? []
        : calculo.filas.map((f) => ({
            metodoPagoId: f.metodo!.id,
            ...(f.efectivo ? { montoRecibido: f.importe! } : { monto: f.importe! }),
            ...(f.metodo!.requiereReferencia ? { referencia: f.pago.referencia.trim() } : {}),
          })),
    totalEsperado: total,
    ...(fiar && cliente ? { fiado: { clienteId: cliente.id } } : {}),
    claveIdempotencia: clave,
  });

  const confirmar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current || !(listo || sinRespuesta)) return;
    enCurso.current = true;
    setEnviando(true);
    const solicitud = sinRespuesta ?? armarSolicitud();
    try {
      const resultado = await cobrarCuenta(cuentaId, solicitud);
      invalidar();
      onCobrado(resultado);
    } catch (err) {
      invalidar();
      const respondio = err instanceof ErrorApiCliente && err.status < 500;
      setSinRespuesta(respondio ? null : solicitud);
      if (err instanceof ErrorApiCliente && err.codigo === 'CUENTA_CERRADA') onCerrar();
      // El crédito del cliente cambió desde que se buscó: que se vuelva a elegir
      if (err instanceof ErrorApiCliente && err.codigo === 'LIMITE_CREDITO') setCliente(null);
      await avisar({
        titulo: respondio ? 'No se cobró' : 'Sin respuesta del servidor',
        mensaje:
          respondio && err instanceof Error
            ? err.message
            : 'No sabemos si el cobro llegó. Toca «Reintentar cobro»: no se cobrará dos veces.',
      });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const anular = async (motivo: string) => {
    const anulada = await anularCuenta(cuentaId, { motivo }).finally(invalidar);
    onCerrar();
    await avisar({
      titulo: 'Cuenta anulada',
      mensaje: `La cuenta N.º ${anulada.numero} quedó anulada y el consumo volvió al stock.`,
    });
  };

  const textoBoton = enviando
    ? 'Cobrando…'
    : sinRespuesta
      ? 'Reintentar cobro'
      : total === 0
        ? 'Cerrar la cuenta'
        : fiar
          ? `Fiar ${formatoBs(calculo.falta)}`
          : `Cobrar ${formatoBs(total)}`;

  const puedeDescuento = puede('cuentas.descuento') && abierta && total > 0;

  return (
    <>
      <Dialogo
        abierto
        extraAncho
        titulo="Cobrar"
        mensaje={`Cobro · ${nombreMesa.toUpperCase()}`}
        onCerrar={() => {
          if (!enCurso.current) onCerrar();
        }}
        alDevolverFoco={alDevolverFoco}
        acciones={
          <>
            <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
              Cancelar
            </Boton>
            <Boton
              type="submit"
              form={ID_FORMULARIO}
              variante="primario"
              altoExtra
              className="min-w-[12rem] font-semibold"
              disabled={enviando || !(listo || sinRespuesta)}
              aria-busy={enviando}
            >
              {textoBoton}
            </Boton>
          </>
        }
      >
        <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void confirmar(e)} className="flex flex-col gap-3">
          {!detalle ? (
            cuenta.isError ? (
              <div className="flex flex-col items-start gap-2" role="alert">
                <p className="text-sm text-[var(--sec)]">{cuenta.error.message}</p>
                <Boton onClick={() => void cuenta.refetch()}>Reintentar</Boton>
              </div>
            ) : (
              <p className="text-sm text-[var(--sec)]" aria-busy="true">
                Calculando la cuenta…
              </p>
            )
          ) : (
            <>
              {detalle.estado !== 'ABIERTA' && !enviando ? (
                <p className="text-sm font-semibold text-[var(--ocupada)]" role="alert">
                  Esta cuenta ya fue cobrada o anulada.
                </p>
              ) : null}

              {/* 1 · Total a cobrar, lo primero que se lee */}
              <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 rounded-md border border-[var(--lin)] bg-[var(--bg)] px-4 py-3">
                <div className="flex min-w-0 flex-col">
                  <span className="etiqueta text-[var(--sec)]">Total a cobrar</span>
                  <span className="font-[family-name:var(--fuente-cifras)] text-[2.25rem] font-semibold leading-tight tracking-tight tabular-nums">
                    {formatoBs(total)}
                  </span>
                </div>
                <span className="pb-1.5 text-xs text-[var(--sec)]">
                  {detalle.cuentaOrigenNumero != null
                    ? `Dividida de la cuenta #${detalle.cuentaOrigenNumero}`
                    : `Cuenta N.º ${detalle.numero}`}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-4">
                {/* 2 · Forma de pago */}
                <div className="flex min-w-0 flex-col gap-3">
                  {total === 0 ? (
                    <p className="text-sm text-[var(--sec)]">No hay nada que cobrar: al confirmar se cierra la cuenta.</p>
                  ) : metodos.isError && !metodos.data ? (
                    <div className="flex flex-col items-start gap-2" role="alert">
                      <p className="text-sm text-[var(--sec)]">{metodos.error.message}</p>
                      <Boton onClick={() => void metodos.refetch()}>Reintentar</Boton>
                    </div>
                  ) : !metodos.data ? (
                    <p className="text-sm text-[var(--sec)]" aria-busy="true">
                      Cargando formas de pago…
                    </p>
                  ) : simple && filaUnica ? (
                    <>
                      <section className="flex flex-col gap-1.5" aria-label="Forma de pago">
                        <span className="etiqueta-campo text-[var(--sec)]">¿Cómo paga?</span>
                        <BotonesMetodo
                          grandes
                          metodos={disponibles}
                          elegidoId={filaUnica.metodo?.id}
                          disabled={bloqueado}
                          onElegir={(m) => cambiarPago(filaUnica.pago.id, { metodoId: m.id, referencia: '' })}
                        />
                      </section>

                      {filaUnica.efectivo ? (
                        <div className="flex flex-col gap-2">
                          <CampoMonto
                            etiqueta="Recibe (lo que entrega el cliente)"
                            valor={filaUnica.pago.monto}
                            onCambio={(monto) => cambiarPago(filaUnica.pago.id, { monto })}
                            disabled={bloqueado}
                          />
                          <div className="flex flex-wrap gap-1.5" aria-label="Montos rápidos">
                            <AtajoMonto
                              texto="Exacto"
                              activo={filaUnica.pago.monto === total}
                              disabled={bloqueado}
                              onClick={() => cambiarPago(filaUnica.pago.id, { monto: total })}
                            />
                            {montosRapidos(total).map((m) => (
                              <AtajoMonto
                                key={m}
                                texto={formatoBs(m)}
                                activo={filaUnica.pago.monto === m}
                                disabled={bloqueado}
                                onClick={() => cambiarPago(filaUnica.pago.id, { monto: m })}
                              />
                            ))}
                          </div>
                        </div>
                      ) : filaUnica.metodo?.requiereReferencia ? (
                        <CampoTexto
                          etiqueta="Referencia del pago (número del comprobante)"
                          valor={filaUnica.pago.referencia}
                          onCambio={(v) => cambiarPago(filaUnica.pago.id, { referencia: v.slice(0, 80) })}
                          maxLength={80}
                          autoComplete="off"
                          disabled={bloqueado}
                        />
                      ) : null}

                      <ResultadoPago
                        etiqueta={
                          filaUnica.efectivo
                            ? calculo.falta > 0 && filaUnica.pago.monto
                              ? 'Falta'
                              : 'Cambio'
                            : `Cobra con ${filaUnica.metodo?.nombre ?? 'este método'}`
                        }
                        monto={
                          filaUnica.efectivo
                            ? calculo.falta > 0 && filaUnica.pago.monto
                              ? calculo.falta
                              : calculo.cambio
                            : total
                        }
                        tono={
                          filaUnica.efectivo && calculo.falta > 0 && filaUnica.pago.monto
                            ? 'falta'
                            : filaUnica.efectivo && calculo.cambio > 0
                              ? 'cambio'
                              : 'neutro'
                        }
                        ayuda={
                          filaUnica.efectivo && !filaUnica.pago.monto
                            ? 'Escribe lo que entrega el cliente o toca «Exacto».'
                            : undefined
                        }
                      />
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="etiqueta text-[var(--sec)]">
                          {fiar ? 'Fiar a un cliente' : 'Pagar con varios métodos'}
                        </span>
                        <EnlaceDiscreto disabled={bloqueado} onClick={fiar ? alternarFiado : volverASimple}>
                          {fiar ? 'Volver a cobrar normal' : 'Volver a un solo método'}
                        </EnlaceDiscreto>
                      </div>
                      <p className="-mt-2 text-xs text-[var(--sec)]">
                        {fiar
                          ? 'Elige al cliente. Lo que no pague ahora queda en su saldo para cobrárselo después.'
                          : 'Reparte el total entre efectivo y otros métodos (QR, tarjeta…). Solo el efectivo da cambio.'}
                      </p>
                      {fiar ? <BuscadorCliente elegido={cliente} onElegir={setCliente} disabled={bloqueado} /> : null}

                      {calculo.filas.map((fila, n) => (
                        <LineaPago
                          key={fila.pago.id}
                          titulo={fiar ? `Pago a cuenta ${n + 1}` : `Pago ${n + 1}`}
                          fila={fila}
                          metodos={disponibles}
                          efectivoOcupado={hayEfectivo && !fila.efectivo}
                          disabled={bloqueado}
                          onCambio={(cambios) => cambiarPago(fila.pago.id, cambios)}
                          onCompletar={fiar ? undefined : () => cambiarPago(fila.pago.id, { monto: calculo.loQueFalta(fila.pago.id) })}
                          textoCompletar="Lo que falta"
                          onQuitar={
                            pagos.length > 1 || fiar
                              ? () => setPagos((lista) => lista.filter((p) => p.id !== fila.pago.id))
                              : undefined
                          }
                        />
                      ))}

                      {puedeAgregar ? (
                        <Boton className="self-start" disabled={bloqueado} onClick={agregarPago}>
                          {fiar ? 'Agregar un pago a cuenta' : 'Agregar otro método'}
                        </Boton>
                      ) : null}

                      <ResultadoPago
                        etiqueta={fiar ? 'Se fía' : calculo.falta > 0 ? 'Falta' : 'Cambio'}
                        monto={fiar || calculo.falta > 0 ? calculo.falta : calculo.cambio}
                        tono={fiar ? 'neutro' : calculo.falta > 0 ? 'falta' : calculo.cambio > 0 ? 'cambio' : 'neutro'}
                      />
                    </>
                  )}

                  {calculo.problema ? <p className="text-xs text-[var(--ocupada)]">{calculo.problema}</p> : null}
                  {sinCredito ? (
                    <p className="text-xs text-[var(--ocupada)]">Supera el crédito disponible de {cliente!.nombre}.</p>
                  ) : null}

                  {/* 3 · Opciones avanzadas, detrás de enlaces discretos */}
                  {simple && total > 0 && metodos.data && (puedeAgregar || puede('cuentas.fiar')) ? (
                    <ul className="flex flex-col gap-1.5 border-t border-[var(--lin)] pt-2.5">
                      {puedeAgregar && disponibles.length > 1 ? (
                        <OpcionAvanzada
                          titulo="Pagar con varios métodos"
                          ayuda="Por ejemplo, una parte en efectivo y otra con QR."
                          disabled={bloqueado}
                          onClick={activarMixto}
                        />
                      ) : null}
                      {puede('cuentas.fiar') ? (
                        <OpcionAvanzada
                          titulo="Fiar a un cliente"
                          ayuda="El cliente paga después; la cuenta queda en su saldo."
                          disabled={bloqueado}
                          onClick={alternarFiado}
                        />
                      ) : null}
                    </ul>
                  ) : null}
                </div>

                {/* Detalle de la cuenta: para revisar, no hace falta tocarlo para cobrar */}
                <aside className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] p-3 lg:self-start">
                  <span className="etiqueta text-[var(--sec)]">Detalle de la cuenta</span>
                  <BloqueDetalleTiempo partida={partida} desfaseMs={desfaseMs} totalTiempo={detalle.totales.tiempo} />
                  <ul className="flex max-h-[24dvh] flex-col gap-1 overflow-y-auto text-sm">
                    {detalle.partidas.map((p) =>
                      p.monto > 0 ? (
                        <li key={p.sesionId} className="flex justify-between gap-2">
                          <span className="min-w-0 truncate">Tiempo de mesa</span>
                          <span className="cifras-sm shrink-0">{formatoBs(p.monto)}</span>
                        </li>
                      ) : null,
                    )}
                    {detalle.items
                      .filter((i) => i.tipo !== 'TIEMPO')
                      .map((i) => (
                        <li key={i.id} className="flex justify-between gap-2">
                          <span className="min-w-0 truncate" title={i.descripcion}>
                            {i.cantidad}× {i.descripcion}
                          </span>
                          <span className="cifras-sm shrink-0">{formatoBs(i.subtotal)}</span>
                        </li>
                      ))}
                  </ul>

                  {puedeDescuento || puedeAnular ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--lin)] pt-2">
                      {puedeDescuento ? (
                        <Boton disabled={bloqueado} onClick={() => setInterno({ tipo: 'descuento', item: null })}>
                          Hacer un descuento
                        </Boton>
                      ) : null}
                      {puedeAnular ? (
                        <Boton variante="fantasma" disabled={bloqueado} onClick={() => setInterno({ tipo: 'anular' })}>
                          Anular cuenta
                        </Boton>
                      ) : null}
                    </div>
                  ) : null}

                  <details className="group border-t border-[var(--lin)] pt-2">
                    <summary className="flex min-h-[28px] cursor-pointer list-none items-center text-xs font-semibold text-[var(--sec)] hover:text-[var(--txt)] [@media(pointer:coarse)]:min-h-[var(--control-h)]">
                      <span aria-hidden className="mr-1 inline-block transition-transform group-open:rotate-90">
                        ›
                      </span>
                      Datos para la nota (NIT, razón social)
                    </summary>
                    <div className="mt-2 flex flex-col gap-2">
                      <CampoTexto etiqueta="NIT / CI (opcional)" valor={nit} onCambio={setNit} autoComplete="off" disabled={bloqueado} />
                      <CampoTexto etiqueta="Razón social" valor={razonSocial} onCambio={setRazonSocial} autoComplete="off" disabled={bloqueado} />
                    </div>
                  </details>
                </aside>
              </div>
            </>
          )}
        </form>
      </Dialogo>

      {/* Fuera del formulario: sus envíos no deben llegar al del cobro */}
      {interno?.tipo === 'descuento' && detalle ? (
        <DialogoDescuento
          cuentaId={cuentaId}
          item={interno.item}
          base={interno.item ? interno.item.subtotal : detalle.totales.total}
          limite={usuario.usuario.esPropietario ? null : limiteDescuento(usuario.permisos['cuentas.descuento'])}
          onCerrar={() => setInterno(null)}
        />
      ) : null}
      {interno?.tipo === 'anular' && detalle ? (
        <DialogoMotivo
          titulo={`¿Anular la cuenta N.º ${detalle.numero}?`}
          mensaje="No se cobra nada: el consumo vuelve al stock, la partida se cancela y la mesa queda libre. No se puede deshacer."
          textoConfirmar="Anular cuenta"
          tituloError="No se anuló la cuenta"
          modo="opciones-anular-cuenta"
          onConfirmar={anular}
          onCerrar={() => setInterno(null)}
        />
      ) : null}
    </>
  );
}

/** Billetes que superan el total; si el total es alto, montos redondos por encima. */
function montosRapidos(total: number): number[] {
  const billetes = BILLETES.filter((b) => b > total);
  if (billetes.length >= 3) return billetes;
  const redondos = [Math.ceil(total / 50) * 50, Math.ceil(total / 100) * 100, Math.ceil(total / 100) * 100 + 100].filter(
    (m) => m > total,
  );
  return [...new Set([...billetes, ...redondos])].sort((a, b) => a - b).slice(0, 5);
}

function AtajoMonto({
  texto,
  activo,
  disabled,
  onClick,
}: {
  texto: string;
  activo: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      disabled={disabled}
      className={[
        'min-h-[var(--control-h)] min-w-[3.5rem] rounded-sm border px-3 text-sm font-semibold tabular-nums disabled:opacity-50',
        activo ? 'border-[var(--txt)] bg-[var(--txt)] text-[var(--bg)]' : 'border-[var(--linf)] hover:bg-[var(--ele)]',
      ].join(' ')}
      onClick={onClick}
    >
      {texto}
    </button>
  );
}

/** Cambio, lo que falta o lo que se fía, grande y en vivo para lectores de pantalla. */
function ResultadoPago({
  etiqueta,
  monto,
  tono,
  ayuda,
}: {
  etiqueta: string;
  monto: number;
  tono: 'cambio' | 'falta' | 'neutro';
  ayuda?: string;
}) {
  const color = tono === 'cambio' ? 'text-[var(--libre)]' : tono === 'falta' ? 'text-[var(--ocupada)]' : '';
  const borde = tono === 'cambio' ? 'border-[var(--libre)]' : tono === 'falta' ? 'border-[var(--ocupada)]' : 'border-[var(--lin)]';
  return (
    <div className={`flex flex-col rounded-md border bg-[var(--bg)] px-3 py-2 ${borde}`} aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <span className={`etiqueta ${color || 'text-[var(--sec)]'}`}>{etiqueta}</span>
        <span className={`cifras-xl ${color}`}>{formatoBs(monto)}</span>
      </div>
      {ayuda ? <span className="text-xs text-[var(--sec)]">{ayuda}</span> : null}
    </div>
  );
}

function EnlaceDiscreto({ children, disabled, onClick }: { children: ReactNode; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="min-h-[28px] rounded-sm text-xs font-semibold text-[var(--sec)] underline underline-offset-2 hover:text-[var(--txt)] disabled:opacity-50 [@media(pointer:coarse)]:min-h-[var(--control-h)]"
    >
      {children}
    </button>
  );
}

function OpcionAvanzada({
  titulo,
  ayuda,
  disabled,
  onClick,
}: {
  titulo: string;
  ayuda: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="group flex min-h-[var(--control-h)] w-full flex-col items-start rounded-sm px-1 py-1 text-left disabled:opacity-50"
      >
        <span className="text-sm font-semibold text-[var(--txt)] underline decoration-[var(--linf)] underline-offset-2 group-hover:decoration-[var(--txt)]">
          {titulo}
        </span>
        <span className="text-xs text-[var(--sec)]">{ayuda}</span>
      </button>
    </li>
  );
}
