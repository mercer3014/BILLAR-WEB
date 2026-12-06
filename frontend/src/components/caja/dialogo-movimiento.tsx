'use client';

import { useRef, useState, type FormEvent } from 'react';
import { MAX_CONCEPTO_CAJA, MAX_MONTO_CAJA, type ClaseMovimientoCaja, type CrearMovimientoCaja, type MotivoCaja } from '@taco/shared';
import { ACCION_MOVIMIENTO } from '@/components/caja/textos-caja';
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
    titulo: ACCION_MOVIMIENTO.SANGRIA.titulo,
    mensaje: 'El efectivo sale de la gaveta y se guarda en la caja fuerte. No cuenta como gasto.',
    boton: 'Retirar a caja fuerte',
  },
  INGRESO: {
    titulo: ACCION_MOVIMIENTO.INGRESO.titulo,
    mensaje: ACCION_MOVIMIENTO.INGRESO.ayuda,
    boton: 'Agregar efectivo',
  },
  EGRESO: {
    titulo: ACCION_MOVIMIENTO.EGRESO.titulo,
    mensaje: ACCION_MOVIMIENTO.EGRESO.ayuda,
    boton: 'Registrar gasto',
  },
};

const ETIQUETA_DETALLE: Record<ClaseMovimientoCaja, string> = {
  SANGRIA: 'Detalle (quién lo guarda o para qué)',
  INGRESO: 'Detalle (de dónde viene el efectivo)',
  EGRESO: 'Detalle (qué se compró o a quién se pagó)',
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
    if (concepto.trim().length < 3) nuevos.concepto = 'Escribe el detalle (mínimo 3 letras).';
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
      amplio={opciones.length > 1}
      titulo={textos.titulo}
      mensaje={
        conLimite ? `${textos.mensaje} Tu límite es ${formatoBs(limite)}.` : textos.mensaje
      }
      onCerrar={cerrar}
      acciones={
        <>
          <Boton variante="fantasma" onClick={cerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Guardando…' : sinRespuesta ? 'Reintentar' : textos.boton}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <CampoMonto
            etiqueta="Monto (Bs)"
            valor={monto}
            onCambio={setMonto}
            mensajeError={errores.monto}
            disabled={bloqueado}
          />
        </div>
        <div className="sm:col-span-8">
          <CampoTexto
            etiqueta={ETIQUETA_DETALLE[clase]}
            variante="textoLibre"
            valor={concepto}
            onCambio={(v) => setConcepto(v.slice(0, MAX_CONCEPTO_CAJA))}
            maxLength={MAX_CONCEPTO_CAJA}
            mensajeError={errores.concepto}
            autoComplete="off"
            disabled={bloqueado}
          />
        </div>

        {opciones.length > 1 || (clase !== 'SANGRIA' && opciones.length > 0) ? (
          <fieldset className="flex flex-col gap-1 sm:col-span-12">
            <legend className="etiqueta-campo mb-1">Motivo</legend>
            <div className="flex flex-wrap gap-1.5">
              {opciones.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={m.id === motivo?.id}
                  disabled={bloqueado}
                  onClick={() => setMotivoId(m.id)}
                  className={[
                    'min-h-[38px] rounded-sm border border-[var(--linf)] px-3 py-1 text-xs font-semibold disabled:cursor-not-allowed ',
                    m.id === motivo?.id ? 'bg-[var(--txt)] text-[var(--bg)]' : 'bg-[var(--bg)] text-[var(--txt)]',
                  ].join(' ')}
                >
                  {m.nombre}
                </button>
              ))}
            </div>
            {errores.motivo ? (
              <p className="text-xs text-[var(--ocupada)]" role="alert">
                {errores.motivo}
              </p>
            ) : null}
          </fieldset>
        ) : clase !== 'SANGRIA' ? (
          <p className="text-xs text-[var(--ocupada)] sm:col-span-12" role="alert">
            No hay motivos configurados para este movimiento.
          </p>
        ) : null}
      </form>
    </Dialogo>
  );
}
