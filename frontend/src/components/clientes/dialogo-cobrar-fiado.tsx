'use client';

import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  cobrarFiadoSchema,
  type EstadoCuentaCliente,
  type MetodoPagoDisponible,
  type ResultadoCobroFiado,
} from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CLASE_CONTROL_COMPACTO } from '@/components/ui/campo';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useInvalidarClientesYReservas } from '@/hooks/use-clientes';
import { useMetodosPago } from '@/hooks/use-cuenta';
import { cobrarFiadoCliente } from '@/services/clientes.service';
import { ErrorApiCliente } from '@/services/api';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { formatoBs } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-cobrar-fiado';

type Props = {
  estadoCuenta: EstadoCuentaCliente;
  cuentaInicialId?: string | null;
  onCerrar: () => void;
  onCobrado: (resultado: ResultadoCobroFiado) => void;
};

export function DialogoCobrarFiado({ estadoCuenta, cuentaInicialId = null, onCerrar, onCobrado }: Props) {
  const invalidar = useInvalidarClientesYReservas();
  const consultaMetodos = useMetodosPago();
  const idSelectCuenta = useId();
  const idSelectMetodo = useId();

  const metodosDisponibles = useMemo(
    () => (consultaMetodos.data ?? []).filter((m) => m.disponibleAlCobrar),
    [consultaMetodos.data],
  );

  const [cuentaId, setCuentaId] = useState<string>(cuentaInicialId ?? '');
  const [metodoElegidoId, setMetodoElegidoId] = useState<string>('');
  const cuentaSeleccionada = estadoCuenta.cuentasPendientes.find((c) => c.id === cuentaId) ?? null;
  const saldoObjetivo = cuentaSeleccionada ? cuentaSeleccionada.saldo : estadoCuenta.saldoTotal;

  const [monto, setMonto] = useState<number | null>(saldoObjetivo);
  const [montoRecibido, setMontoRecibido] = useState<number | null>(saldoObjetivo);
  const [referencia, setReferencia] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const claveRef = useRef<string | null>(null);
  const enCurso = useRef(false);

  const metodoActivo: MetodoPagoDisponible | null =
    metodosDisponibles.find((m) => m.id === metodoElegidoId) ?? metodosDisponibles[0] ?? null;

  const esEfectivo = metodoActivo?.afectaEfectivo ?? true;
  const cambioCalculado =
    esEfectivo && monto !== null && montoRecibido !== null && montoRecibido >= monto
      ? Number((montoRecibido - monto).toFixed(2))
      : 0;

  const alCambiarCuenta = (siguienteId: string) => {
    setCuentaId(siguienteId);
    const objetivo =
      estadoCuenta.cuentasPendientes.find((c) => c.id === siguienteId)?.saldo ?? estadoCuenta.saldoTotal;
    setMonto(objetivo);
    setMontoRecibido(objetivo);
    claveRef.current = null;
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;

    const nuevos: Record<string, string> = {};
    if (!metodoActivo) {
      nuevos.metodoPagoId = 'Elige un método de pago.';
    }
    if (monto === null || monto <= 0) {
      nuevos.monto = 'Indica un monto mayor que cero.';
    } else if (monto > saldoObjetivo + 0.001) {
      nuevos.monto = `No puede superar ${formatoBs(saldoObjetivo)}.`;
    }
    if (esEfectivo && monto !== null && montoRecibido !== null && montoRecibido < monto) {
      nuevos.montoRecibido = 'El efectivo recibido no cubre el monto.';
    }
    if (metodoActivo?.requiereReferencia && !referencia.trim()) {
      nuevos.referencia = `Escribe la referencia de ${metodoActivo.nombre}.`;
    }

    if (Object.keys(nuevos).length > 0 || !metodoActivo || monto === null) {
      setErrores(nuevos);
      return;
    }

    const clave = claveRef.current ?? nuevaClaveIdempotencia();
    claveRef.current = clave;

    const datos = {
      ...(cuentaId ? { cuentaId } : {}),
      metodoPagoId: metodoActivo.id,
      monto,
      ...(esEfectivo && montoRecibido !== null ? { montoRecibido } : {}),
      ...(referencia.trim() ? { referencia: referencia.trim() } : {}),
      claveIdempotencia: clave,
    };

    const validacion = cobrarFiadoSchema.safeParse(datos);
    if (!validacion.success) {
      const mapa: Record<string, string> = {};
      for (const issue of validacion.error.issues) {
        const campo = String(issue.path[0] ?? 'monto');
        if (!mapa[campo]) mapa[campo] = issue.message;
      }
      setErrores(mapa);
      return;
    }

    setErrores({});
    enCurso.current = true;
    setEnviando(true);
    try {
      const resultado = await cobrarFiadoCliente(estadoCuenta.cliente.id, validacion.data);
      claveRef.current = null;
      invalidar();
      onCobrado(resultado);
    } catch (err) {
      const respondio = err instanceof ErrorApiCliente && err.status < 500;
      if (respondio) claveRef.current = null;
      invalidar();
      await avisar({
        titulo: 'No se pudo cobrar el fiado',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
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
      titulo={`Cobrar fiado · ${estadoCuenta.cliente.nombre}`}
      mensaje={`Deuda pendiente actual: ${formatoBs(estadoCuenta.saldoTotal)}. Puedes cobrar el total o un abono parcial.`}
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton
            type="submit"
            form={ID_FORMULARIO}
            variante="primario"
            disabled={enviando || consultaMetodos.isPending || !metodoActivo}
            aria-busy={enviando}
          >
            {enviando ? 'Registrando…' : 'Registrar cobro'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="flex flex-col gap-0.5 sm:col-span-7">
          <label htmlFor={idSelectCuenta} className="etiqueta texto-secundario text-xs leading-tight">
            Aplicar a
          </label>
          <select
            id={idSelectCuenta}
            value={cuentaId}
            disabled={enviando}
            onChange={(e) => alCambiarCuenta(e.target.value)}
            className={CLASE_CONTROL_COMPACTO}
          >
            <option value="">Abono general (más antiguas primero · {formatoBs(estadoCuenta.saldoTotal)})</option>
            {estadoCuenta.cuentasPendientes.map((c) => (
              <option key={c.id} value={c.id}>
                Cuenta N.º {c.numero} {c.mesa ? `· ${c.mesa}` : ''} · saldo {formatoBs(c.saldo)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-0.5 sm:col-span-5">
          <label htmlFor={idSelectMetodo} className="etiqueta texto-secundario text-xs leading-tight">
            Método de pago
          </label>
          <select
            id={idSelectMetodo}
            value={metodoActivo?.id ?? ''}
            disabled={enviando || consultaMetodos.isPending}
            onChange={(e) => {
              setMetodoElegidoId(e.target.value);
              claveRef.current = null;
            }}
            className={CLASE_CONTROL_COMPACTO}
          >
            {metodosDisponibles.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
          {errores.metodoPagoId ? (
            <p className="text-xs leading-tight text-[var(--ocupada)]" role="alert">
              {errores.metodoPagoId}
            </p>
          ) : null}
        </div>

        <div className="sm:col-span-4">
          <CampoMonto
            etiqueta="Monto a abonar (Bs)"
            valor={monto}
            onCambio={(v) => {
              setMonto(v);
              if (esEfectivo) setMontoRecibido(v);
              claveRef.current = null;
            }}
            mensajeError={errores.monto}
            disabled={enviando}
          />
        </div>

        {esEfectivo ? (
          <div className="sm:col-span-4">
            <CampoMonto
              etiqueta="Efectivo recibido (Bs)"
              valor={montoRecibido}
              onCambio={(v) => {
                setMontoRecibido(v);
                claveRef.current = null;
              }}
              mensajeError={errores.montoRecibido}
              disabled={enviando}
            />
          </div>
        ) : metodoActivo?.requiereReferencia ? (
          <div className="sm:col-span-8">
            <CampoTexto
              etiqueta={`Referencia (${metodoActivo.nombre})`}
              variante="textoLibre"
              valor={referencia}
              onCambio={(v) => {
                setReferencia(v);
                claveRef.current = null;
              }}
              mensajeError={errores.referencia}
              disabled={enviando}
            />
          </div>
        ) : null}

        {esEfectivo ? (
          <div className="flex flex-col justify-end sm:col-span-4">
            {cambioCalculado > 0 ? (
              <p
                className="flex min-h-[40px] items-center justify-between rounded-sm border border-[var(--libre)] bg-[var(--ele)] px-2.5 text-xs [@media(pointer:coarse)]:min-h-[44px]"
                aria-live="polite"
              >
                <span className="text-[var(--sec)]">Cambio</span>
                <strong className="cifras-md text-[var(--libre)]">{formatoBs(cambioCalculado)}</strong>
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                <Boton
                  variante="secundario"
                  className="!min-h-[40px] flex-1 !px-2.5 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                  disabled={enviando}
                  onClick={() => {
                    setMonto(saldoObjetivo);
                    setMontoRecibido(saldoObjetivo);
                    claveRef.current = null;
                  }}
                >
                  Total ({formatoBs(saldoObjetivo)})
                </Boton>
                {saldoObjetivo >= 2 ? (
                  <Boton
                    variante="secundario"
                    className="!min-h-[40px] !px-2.5 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                    disabled={enviando}
                    onClick={() => {
                      const mitad = Number((saldoObjetivo / 2).toFixed(2));
                      setMonto(mitad);
                      setMontoRecibido(mitad);
                      claveRef.current = null;
                    }}
                  >
                    Mitad
                  </Boton>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {!esEfectivo || cambioCalculado > 0 ? (
          <div className="flex flex-wrap gap-1.5 sm:col-span-12">
            <Boton
              variante="secundario"
              className="!min-h-[36px] !px-3 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
              disabled={enviando}
              onClick={() => {
                setMonto(saldoObjetivo);
                if (esEfectivo) setMontoRecibido(saldoObjetivo);
                claveRef.current = null;
              }}
            >
              Total ({formatoBs(saldoObjetivo)})
            </Boton>
            {saldoObjetivo >= 2 ? (
              <Boton
                variante="secundario"
                className="!min-h-[36px] !px-3 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                disabled={enviando}
                onClick={() => {
                  const mitad = Number((saldoObjetivo / 2).toFixed(2));
                  setMonto(mitad);
                  if (esEfectivo) setMontoRecibido(mitad);
                  claveRef.current = null;
                }}
              >
                Mitad ({formatoBs(Number((saldoObjetivo / 2).toFixed(2)))})
              </Boton>
            ) : null}
          </div>
        ) : null}

        {esEfectivo && metodoActivo?.requiereReferencia ? (
          <div className="sm:col-span-12">
            <CampoTexto
              etiqueta={`Referencia (${metodoActivo.nombre})`}
              variante="textoLibre"
              valor={referencia}
              onCambio={(v) => {
                setReferencia(v);
                claveRef.current = null;
              }}
              mensajeError={errores.referencia}
              disabled={enviando}
            />
          </div>
        ) : null}
      </form>
    </Dialogo>
  );
}
