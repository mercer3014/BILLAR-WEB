'use client';

import { useRef, useState, type FormEvent } from 'react';
import {
  repartirPagos,
  type CobrarCuenta,
  type DetalleCuenta,
  type MetodoPagoDisponible,
  type ResultadoCobro,
} from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useCuenta, useInvalidarOperacion, useMetodosPago } from '@/hooks/use-cuenta';
import { ErrorApiCliente } from '@/services/api';
import { cobrarCuenta } from '@/services/cuentas.service';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { formatoBs, formatoDuracion } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-cobrar';

type Props = {
  cuentaId: string;
  nombreMesa: string;
  onCerrar: () => void;
  onCobrado: (resultado: ResultadoCobro) => void;
  alDevolverFoco: () => void;
};

/** Desglose y confirmación del cobro. Los importes vienen calculados del servidor. */
export function DialogoCobrar({ cuentaId, nombreMesa, onCerrar, onCobrado, alDevolverFoco }: Props) {
  const invalidar = useInvalidarOperacion();
  // El tiempo sigue corriendo mientras se cobra: se vuelve a pedir para no mostrar un total viejo
  const cuenta = useCuenta(cuentaId, { refetchInterval: 10_000 });
  const metodos = useMetodosPago();
  // Una clave por apertura del diálogo: reenviar el mismo intento no cobra dos veces
  const [clave] = useState(nuevaClaveIdempotencia);
  const [metodoId, setMetodoId] = useState<string | null>(null);
  const [recibido, setRecibido] = useState<number | null>(null);
  const [referencia, setReferencia] = useState('');
  const [enviando, setEnviando] = useState(false);
  /** Envío del que no hubo respuesta: no se sabe si se cobró, así que solo se puede repetir igual */
  const [sinRespuesta, setSinRespuesta] = useState<CobrarCuenta | null>(null);
  const enCurso = useRef(false);

  const detalle = cuenta.data;
  const disponibles = (metodos.data ?? []).filter((m) => m.disponibleAlCobrar);
  const metodo: MetodoPagoDisponible | null =
    disponibles.find((m) => m.id === metodoId) ?? disponibles.find((m) => m.afectaEfectivo) ?? disponibles[0] ?? null;

  const total = detalle?.totales.saldo ?? 0;
  const efectivo = metodo?.afectaEfectivo ?? false;
  const reparto =
    efectivo && recibido !== null ? repartirPagos(total, [{ esEfectivo: true, montoRecibido: recibido }]) : null;
  const falta =
    efectivo && recibido !== null ? Math.max(0, Math.round(total * 100) - Math.round(recibido * 100)) / 100 : 0;
  const faltaReferencia = Boolean(metodo?.requiereReferencia) && !referencia.trim();
  const listo =
    detalle?.estado === 'ABIERTA' &&
    (total === 0 || (metodo !== null && !faltaReferencia && (!efectivo || reparto?.ok === true)));
  const bloqueado = enviando || sinRespuesta !== null;

  const armarSolicitud = (): CobrarCuenta => ({
    pagos:
      total === 0 || !metodo
        ? []
        : [
            {
              metodoPagoId: metodo.id,
              ...(efectivo ? { montoRecibido: recibido ?? total } : { monto: total }),
              ...(metodo.requiereReferencia ? { referencia: referencia.trim() } : {}),
            },
          ],
    totalEsperado: total,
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

  return (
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
            {enviando ? 'Cobrando…' : sinRespuesta ? 'Reintentar cobro' : 'Confirmar cobro'}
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

            <Desglose detalle={detalle} />

            {total === 0 ? (
              <p className="text-sm text-[var(--sec)]">No hay nada que cobrar: al confirmar se cierra la cuenta.</p>
            ) : (
              <>
                <fieldset className="flex flex-col gap-1.5">
                  <legend className="etiqueta texto-secundario mb-1.5">Método de pago</legend>
                  {metodos.isError && !metodos.data ? (
                    <div className="flex flex-col items-start gap-2" role="alert">
                      <p className="text-sm text-[var(--sec)]">{metodos.error.message}</p>
                      <Boton onClick={() => void metodos.refetch()}>Reintentar</Boton>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {disponibles.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={m.id === metodo?.id}
                          disabled={bloqueado}
                          onClick={() => {
                            setMetodoId(m.id);
                            setReferencia('');
                          }}
                          className={[
                            'min-h-11 border border-[var(--linf)] px-2 text-sm font-semibold disabled:cursor-not-allowed',
                            m.id === metodo?.id ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                          ].join(' ')}
                        >
                          {m.nombre}
                        </button>
                      ))}
                    </div>
                  )}
                </fieldset>

                {efectivo ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <CampoMonto
                          etiqueta="Monto recibido"
                          valor={recibido}
                          onCambio={setRecibido}
                          disabled={bloqueado}
                        />
                      </div>
                      <Boton onClick={() => setRecibido(total)} disabled={bloqueado}>
                        Exacto
                      </Boton>
                    </div>
                    <p className="flex items-baseline justify-between gap-3" aria-live="polite">
                      <span className="text-sm font-semibold">{falta > 0 ? 'Falta' : 'Cambio'}</span>
                      <span className={`cifras-lg ${falta > 0 ? 'text-[var(--ocupada)]' : ''}`}>
                        {formatoBs(falta > 0 ? falta : reparto?.ok ? reparto.cambio : 0)}
                      </span>
                    </p>
                  </div>
                ) : null}

                {metodo?.requiereReferencia ? (
                  <CampoTexto
                    etiqueta="Referencia del pago"
                    valor={referencia}
                    onCambio={(v) => setReferencia(v.slice(0, 80))}
                    autoComplete="off"
                    disabled={bloqueado}
                  />
                ) : null}
              </>
            )}
          </>
        )}
      </form>
    </Dialogo>
  );
}

/** Tiempo, consumo y total. */
function Desglose({ detalle }: { detalle: DetalleCuenta }) {
  const { totales } = detalle;
  const partida = detalle.partidas.find((p) => p.estado === 'EN_JUEGO' || p.estado === 'PAUSADA');
  const consumos = detalle.items.filter((i) => i.tipo !== 'TIEMPO');

  return (
    <dl className="flex flex-col gap-1.5">
      {partida || totales.tiempo > 0 ? (
        <Renglon
          titulo="Tiempo"
          monto={totales.tiempo}
          nota={
            partida
              ? `Jugado ${formatoDuracion(partida.minutosJugados)}${
                  partida.minutosCobrados === partida.minutosJugados
                    ? ''
                    : ` · se cobra ${formatoDuracion(partida.minutosCobrados)}`
                }`
              : undefined
          }
        />
      ) : null}

      <Renglon titulo="Consumo" monto={totales.consumo} />
      {consumos.map((i) => (
        <div key={i.id} className="flex justify-between gap-3 pl-3 text-xs text-[var(--sec)]">
          <dt className="min-w-0">
            {i.cantidad} × {i.descripcion}
          </dt>
          <dd className="cifras-sm shrink-0">{formatoBs(i.subtotal)}</dd>
        </div>
      ))}

      {totales.descuento > 0 ? <Renglon titulo="Descuento" monto={-totales.descuento} /> : null}
      <div className="flex items-baseline justify-between gap-3 border-t border-[var(--linf)] pt-2">
        <dt className="titulo-md">Total</dt>
        <dd className="cifras-xl" aria-live="polite">
          {formatoBs(totales.saldo)}
        </dd>
      </div>
    </dl>
  );
}

function Renglon({ titulo, monto, nota }: { titulo: string; monto: number; nota?: string | undefined }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm font-semibold">
      <dt className="min-w-0">
        {titulo}
        {nota ? <span className="block text-xs font-normal text-[var(--sec)]">{nota}</span> : null}
      </dt>
      <dd className="cifras-md shrink-0">{monto < 0 ? `− ${formatoBs(-monto)}` : formatoBs(monto)}</dd>
    </div>
  );
}
