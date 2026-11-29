'use client';

import { useRef, useState, type FormEvent } from 'react';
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
import { DesgloseCuenta } from '@/components/salon/desglose-cuenta';
import { DialogoDescuento } from '@/components/salon/dialogo-descuento';
import { DialogoMotivo } from '@/components/salon/dialogo-motivo';
import { LineaPago } from '@/components/salon/linea-pago';
import { Boton } from '@/components/ui/boton';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useCuenta, useInvalidarOperacion, useMetodosPago } from '@/hooks/use-cuenta';
import { ErrorApiCliente } from '@/services/api';
import { anularCuenta, cobrarCuenta } from '@/services/cuentas.service';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { formatoBs } from '@/utils/formato';
import { calcularPagos, pagoVacio, type PagoEditado } from '@/utils/pagos-cobro';

const ID_FORMULARIO = 'formulario-cobrar';
const MAX_PAGOS = 10;

type Props = {
  cuentaId: string;
  /** Mesa, o «cuenta N.º …» si ya no está en ninguna */
  nombreMesa: string;
  onCerrar: () => void;
  onCobrado: (resultado: ResultadoCobro) => void;
  /** Solo si quien lo abrió puede haber desaparecido; si no, el foco vuelve solo */
  alDevolverFoco?: () => void;
};

type DialogoInterno = { tipo: 'descuento'; item: { id: string; descripcion: string; subtotal: number } | null } | { tipo: 'anular' };

/** Desglose y confirmación del cobro. Los importes vienen calculados del servidor. */
export function DialogoCobrar({ cuentaId, nombreMesa, onCerrar, onCobrado, alDevolverFoco }: Props) {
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
  const [fiar, setFiar] = useState(false);
  const [cliente, setCliente] = useState<ClienteCredito | null>(null);
  const [interno, setInterno] = useState<DialogoInterno | null>(null);
  const [enviando, setEnviando] = useState(false);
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
    setCliente(null);
    // Al fiar, por defecto no se paga nada ahora
    setPagos(fiar ? [pagoVacio(siguienteId.current++)] : []);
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

  return (
    <>
      <Dialogo
        abierto
        amplio
        titulo={`Cobrar ${nombreMesa}`}
        mensaje="Revisa el detalle antes de confirmar."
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
              disabled={enviando || !(listo || sinRespuesta)}
              aria-busy={enviando}
            >
              {enviando ? 'Cobrando…' : sinRespuesta ? 'Reintentar cobro' : fiar ? 'Confirmar fiado' : 'Confirmar cobro'}
            </Boton>
          </>
        }
      >
        <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void confirmar(e)} className="flex flex-col gap-4">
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

              <DesgloseCuenta
                detalle={detalle}
                onDescontarItem={
                  puede('cuentas.descuento') && abierta && !bloqueado
                    ? (item) => setInterno({ tipo: 'descuento', item })
                    : undefined
                }
              />

              {puede('cuentas.descuento') && abierta && total > 0 ? (
                <Boton className="self-start" disabled={bloqueado} onClick={() => setInterno({ tipo: 'descuento', item: null })}>
                  Descuento a la cuenta
                </Boton>
              ) : null}

              {total === 0 ? (
                <p className="text-sm text-[var(--sec)]">No hay nada que cobrar: al confirmar se cierra la cuenta.</p>
              ) : metodos.isError && !metodos.data ? (
                <div className="flex flex-col items-start gap-2" role="alert">
                  <p className="text-sm text-[var(--sec)]">{metodos.error.message}</p>
                  <Boton onClick={() => void metodos.refetch()}>Reintentar</Boton>
                </div>
              ) : (
                <>
                  {puede('cuentas.fiar') ? (
                    <button
                      type="button"
                      aria-pressed={fiar}
                      disabled={bloqueado}
                      onClick={alternarFiado}
                      className={[
                        'min-h-11 border border-[var(--linf)] px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50',
                        fiar ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                      ].join(' ')}
                    >
                      Fiar a un cliente
                    </button>
                  ) : null}
                  {fiar ? <BuscadorCliente elegido={cliente} onElegir={setCliente} disabled={bloqueado} /> : null}

                  {calculo.filas.map((fila, n) => (
                    <LineaPago
                      key={fila.pago.id}
                      titulo={fiar ? `Pago a cuenta ${n + 1}` : pagos.length > 1 ? `Pago ${n + 1}` : 'Método de pago'}
                      fila={fila}
                      metodos={disponibles}
                      efectivoOcupado={hayEfectivo && !fila.efectivo}
                      disabled={bloqueado}
                      onCambio={(cambios) => cambiarPago(fila.pago.id, cambios)}
                      onCompletar={fiar ? undefined : () => cambiarPago(fila.pago.id, { monto: calculo.loQueFalta(fila.pago.id) })}
                      textoCompletar={pagos.length > 1 ? 'Lo que falta' : 'Exacto'}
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

                  <div className="flex flex-col gap-1 border-t border-[var(--lin)] pt-3" aria-live="polite">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold">
                        {fiar ? 'Se fía' : calculo.falta > 0 ? 'Falta' : 'Cambio'}
                      </span>
                      <span className={`cifras-lg ${!fiar && calculo.falta > 0 ? 'text-[var(--ocupada)]' : ''}`}>
                        {formatoBs(fiar || calculo.falta > 0 ? calculo.falta : calculo.cambio)}
                      </span>
                    </p>
                    {calculo.problema ? <p className="text-sm text-[var(--ocupada)]">{calculo.problema}</p> : null}
                    {sinCredito ? (
                      <p className="text-sm text-[var(--ocupada)]">Supera el crédito disponible de {cliente.nombre}.</p>
                    ) : null}
                  </div>
                </>
              )}

              {puedeAnular ? (
                <div className="border-t border-[var(--lin)] pt-3">
                  <Boton variante="fantasma" disabled={bloqueado} onClick={() => setInterno({ tipo: 'anular' })}>
                    Anular cuenta
                  </Boton>
                </div>
              ) : null}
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
          onConfirmar={anular}
          onCerrar={() => setInterno(null)}
        />
      ) : null}
    </>
  );
}
