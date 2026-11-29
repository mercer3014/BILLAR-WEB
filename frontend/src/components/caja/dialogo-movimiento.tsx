'use client';

import { useRef, useState, type FormEvent } from 'react';
import { MAX_CONCEPTO_CAJA, MAX_MONTO_CAJA, type ClaseMovimientoCaja, type CrearMovimientoCaja, type MotivoCaja } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { useInvalidarCaja } from '@/hooks/use-caja';
import { ErrorApiCliente } from '@/services/api';
import { registrarMovimiento } from '@/services/caja.service';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { formatoBs } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-movimiento-caja';

const TEXTOS: Record<ClaseMovimientoCaja, { titulo: string; mensaje: string; boton: string }> = {
  SANGRIA: {
    titulo: 'Sangría a caja fuerte',
    mensaje: 'El efectivo sale de la gaveta y entra a la caja fuerte.',
    boton: 'Registrar sangría',
  },
  INGRESO: { titulo: 'Registrar ingreso', mensaje: 'Efectivo que entra y no es venta.', boton: 'Registrar ingreso' },
  EGRESO: { titulo: 'Registrar egreso', mensaje: 'Efectivo que sale de la gaveta.', boton: 'Registrar egreso' },
};

type Props = {
  clase: ClaseMovimientoCaja;
  motivos: MotivoCaja[];
  /** Límite en Bs para ingresos y egresos; null = sin límite */
  limite: number | null;
  onCerrar: () => void;
};

export function DialogoMovimiento({ clase, motivos, limite, onCerrar }: Props) {
  const invalidar = useInvalidarCaja();
  const [monto, setMonto] = useState<number | null>(null);
  const [motivoId, setMotivoId] = useState<string | null>(null);
  const [concepto, setConcepto] = useState('');
  const [errores, setErrores] = useState<{ monto?: string; motivo?: string; concepto?: string }>({});
  const [enviando, setEnviando] = useState(false);
  /** Envío sin respuesta: no se sabe si quedó registrado, así que solo se puede repetir igual */
  const [sinRespuesta, setSinRespuesta] = useState<CrearMovimientoCaja | null>(null);
  const [clave] = useState(nuevaClaveIdempotencia);
  const enCurso = useRef(false);

  const textos = TEXTOS[clase];
  const opciones = motivos.filter((m) => m.clase === clase);
  const motivo = opciones.find((m) => m.id === motivoId) ?? (opciones.length === 1 ? opciones[0] : undefined);
  const conLimite = clase !== 'SANGRIA' && limite !== null;
  const bloqueado = enviando || sinRespuesta !== null;

  const validar = (): CrearMovimientoCaja | null => {
    const nuevos: typeof errores = {};
    if (monto === null || monto <= 0) nuevos.monto = 'Escribe un monto mayor que cero.';
    else if (monto > MAX_MONTO_CAJA) nuevos.monto = 'El monto es demasiado grande.';
    if (clase !== 'SANGRIA' && !motivo) nuevos.motivo = 'Elige el motivo.';
    if (concepto.trim().length < 3) nuevos.concepto = 'Escribe el concepto (mínimo 3 letras).';
    setErrores(nuevos);
    if (nuevos.monto || nuevos.motivo || nuevos.concepto || monto === null) return null;
    return {
      clase,
      monto,
      concepto: concepto.trim(),
      claveIdempotencia: clave,
      ...(motivo ? { motivoId: motivo.id } : {}),
    };
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const solicitud = sinRespuesta ?? validar();
    if (!solicitud) return;
    enCurso.current = true;
    try {
      if (!sinRespuesta) {
        const seguro = await confirmar({
          titulo: textos.titulo,
          mensaje: `${formatoBs(solicitud.monto)} · ${solicitud.concepto}. Un movimiento registrado no se borra.`,
          confirmarTexto: textos.boton,
        });
        if (!seguro) return;
      }
      setEnviando(true);
      await registrarMovimiento(solicitud);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      const respondio = err instanceof ErrorApiCliente && err.status < 500;
      setSinRespuesta(respondio ? null : solicitud);
      if (err instanceof ErrorApiCliente && err.codigo === 'SIN_TURNO') onCerrar();
      await avisar({
        titulo: respondio ? 'No se registró' : 'Sin respuesta del servidor',
        mensaje:
          respondio && err instanceof Error
            ? err.message
            : 'No sabemos si llegó. Toca «Reintentar»: no se registrará dos veces.',
      });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const cerrar = () => {
    if (!enCurso.current) onCerrar();
  };

  return (
    <Dialogo
      abierto
      titulo={textos.titulo}
      mensaje={textos.mensaje}
      onCerrar={cerrar}
      acciones={
        <>
          <Boton variante="fantasma" onClick={cerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Guardando…' : sinRespuesta ? 'Reintentar' : 'Registrar'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <CampoMonto
              etiqueta="Monto en Bs"
              valor={monto}
              onCambio={setMonto}
              mensajeError={errores.monto}
              disabled={bloqueado}
            />
          </div>
          {conLimite ? (
            <p className="flex min-h-[44px] items-center border border-[var(--lin)] bg-[var(--bg)] px-3 text-xs text-[var(--sec)] sm:col-span-6">
              Tu límite es <span className="cifras-sm ml-1 text-[var(--txt)]">{formatoBs(limite)}</span>
            </p>
          ) : null}
        </div>

        {opciones.length > 1 || (clase !== 'SANGRIA' && opciones.length > 0) ? (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="etiqueta texto-secundario mb-1">Motivo</legend>
            <div className="flex flex-wrap gap-1.5">
              {opciones.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={m.id === motivo?.id}
                  disabled={bloqueado}
                  onClick={() => setMotivoId(m.id)}
                  className={[
                    'min-h-[44px] border border-[var(--linf)] px-3 py-1 text-xs font-semibold disabled:cursor-not-allowed',
                    m.id === motivo?.id ? 'bg-[var(--txt)] text-[var(--bg)]' : 'bg-[var(--bg)] text-[var(--txt)]',
                  ].join(' ')}
                >
                  {m.nombre}
                </button>
              ))}
            </div>
            {errores.motivo ? (
              <p className="text-sm text-[var(--ocupada)]" role="alert">
                {errores.motivo}
              </p>
            ) : null}
          </fieldset>
        ) : clase !== 'SANGRIA' ? (
          <p className="text-sm text-[var(--ocupada)]" role="alert">
            No hay motivos configurados para este movimiento.
          </p>
        ) : null}

        <CampoTexto
          etiqueta="Concepto"
          variante="textoLibre"
          valor={concepto}
          onCambio={(v) => setConcepto(v.slice(0, MAX_CONCEPTO_CAJA))}
          maxLength={MAX_CONCEPTO_CAJA}
          mensajeError={errores.concepto}
          autoComplete="off"
          disabled={bloqueado}
        />
      </form>
    </Dialogo>
  );
}
