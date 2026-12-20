'use client';

import { useRef, useState, type FormEvent } from 'react';
import {
  MAX_COMENTARIO_CIERRE,
  type CerrarTurno,
  type DenominacionCaja,
  type ReporteCaja,
  type ResultadoArqueo,
  type ResumenTurnoCaja,
} from '@taco/shared';
import { ContadorDenominaciones } from '@/components/caja/contador-denominaciones';
import { Boton } from '@/components/ui/boton';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { useInvalidarCaja } from '@/hooks/use-caja';
import { ErrorApiCliente } from '@/services/api';
import { arquearTurno, cerrarTurno } from '@/services/caja.service';
import {
  ESTADO_ARQUEO,
  formatoConSigno,
  lineasDeConteo,
  totalDeCantidades,
  type CantidadesConteo,
} from '@/utils/caja-vista';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { formatoBs } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-cierre-caja';

type Props = {
  turno: ResumenTurnoCaja;
  denominaciones: DenominacionCaja[];
  onCerrar: () => void;
  onCerrado: (reporte: ReporteCaja) => void;
};

/**
 * Cierre en dos pasos: 1) conteo ciego (no se muestra el esperado) y
 * 2) resultado con la diferencia, fondo para el siguiente turno y confirmación.
 */
export function DialogoCierre({ turno, denominaciones, onCerrar, onCerrado }: Props) {
  const invalidar = useInvalidarCaja();
  const [cantidades, setCantidades] = useState<CantidadesConteo>({});
  const [arqueo, setArqueo] = useState<ResultadoArqueo | null>(null);
  const [fondo, setFondo] = useState<number | null>(null);
  const [comentario, setComentario] = useState('');
  const [errorFondo, setErrorFondo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [clave, setClave] = useState(nuevaClaveIdempotencia);
  /** Cierre sin respuesta: se repite igual, con la misma clave */
  const [sinRespuesta, setSinRespuesta] = useState<CerrarTurno | null>(null);
  const enCurso = useRef(false);

  const total = totalDeCantidades(denominaciones, cantidades);
  const hayCuentas = turno.cuentasAbiertas.length > 0;
  const bloqueado = enviando || sinRespuesta !== null;

  const registrarConteo = async () => {
    const seguro = await confirmar({
      titulo: 'Registrar el conteo',
      mensaje: `Contaste ${formatoBs(total)}. El conteo queda guardado, aunque después vuelvas a contar.`,
      confirmarTexto: 'Registrar conteo',
    });
    if (!seguro) return;
    setEnviando(true);
    const resultado = await arquearTurno(turno.id, { conteo: lineasDeConteo(denominaciones, cantidades) });
    invalidar();
    const habitual = turno.caja.fondoEstandar > 0 ? turno.caja.fondoEstandar : turno.fondoInicial;
    setFondo(Math.min(habitual, resultado.contado));
    setErrorFondo('');
    setClave(nuevaClaveIdempotencia());
    setArqueo(resultado);
  };

  const confirmarCierre = async (actual: ResultadoArqueo) => {
    let solicitud = sinRespuesta;
    if (!solicitud) {
      if (fondo === null || fondo > actual.contado) {
        setErrorFondo(
          fondo === null
            ? 'Escribe cuánto queda (puede ser 0).'
            : `No puede superar lo contado: ${formatoBs(actual.contado)}.`,
        );
        return;
      }
      const seguro = await confirmar({
        titulo: 'Cerrar caja',
        mensaje: `Se cierra el turno N.º ${turno.numero}. Quedan ${formatoBs(fondo)} de fondo y se retiran ${formatoBs(actual.contado - fondo)}.`,
        confirmarTexto: 'Cerrar caja',
      });
      if (!seguro) return;
      solicitud = {
        arqueoId: actual.arqueoId,
        fondoSiguiente: fondo,
        claveIdempotencia: clave,
        ...(comentario.trim() ? { comentario: comentario.trim() } : {}),
      };
    }
    setEnviando(true);
    try {
      const { reporte } = await cerrarTurno(turno.id, solicitud);
      onCerrado(reporte);
      invalidar();
    } catch (err) {
      const respondio = err instanceof ErrorApiCliente && err.status < 500;
      setSinRespuesta(respondio ? null : solicitud);
      throw err;
    }
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current || hayCuentas) return;
    enCurso.current = true;
    try {
      if (arqueo) await confirmarCierre(arqueo);
      else await registrarConteo();
    } catch (err) {
      invalidar();
      const codigo = err instanceof ErrorApiCliente ? err.codigo : null;
      const respondio = err instanceof ErrorApiCliente && err.status < 500;
      // La caja cambió después del conteo: hay que contar otra vez
      if (codigo === 'ARQUEO_DESACTUALIZADO' || codigo === 'CUENTAS_ABIERTAS') setArqueo(null);
      if (codigo === 'TURNO_CERRADO') onCerrar();
      await avisar({
        titulo: arqueo ? 'No se cerró la caja' : 'No se registró el conteo',
        mensaje:
          respondio && err instanceof Error
            ? err.message
            : arqueo
              ? 'No sabemos si llegó. Toca «Reintentar cierre»: no se cerrará dos veces.'
              : 'Sin respuesta del servidor. Intenta de nuevo.',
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
      amplio={arqueo !== null || hayCuentas}
      extraAncho={!arqueo && !hayCuentas}
      titulo={arqueo ? 'Resultado del arqueo' : 'Cerrar caja: conteo'}
      mensaje={
        arqueo
          ? 'Revisa la diferencia antes de confirmar el cierre.'
          : 'Paso 1 de 2. Cuenta todo el efectivo de la gaveta, incluido el fondo.'
      }
      onCerrar={cerrar}
      acciones={
        <>
          {arqueo ? (
            <>
              <Boton variante="fantasma" onClick={() => setArqueo(null)} disabled={bloqueado}>
                Contar de nuevo
              </Boton>
              <Boton variante="fantasma" onClick={cerrar} disabled={enviando}>
                Cerrar
              </Boton>
            </>
          ) : (
            <Boton variante="fantasma" onClick={cerrar} disabled={enviando}>
              Cancelar
            </Boton>
          )}
          <Boton
            type="submit"
            form={ID_FORMULARIO}
            variante="primario"
            disabled={enviando || hayCuentas || (arqueo !== null && !arqueo.puedeCerrar)}
            aria-busy={enviando}
          >
            {enviando
              ? 'Enviando…'
              : !arqueo
                ? 'Registrar conteo'
                : sinRespuesta
                  ? 'Reintentar cierre'
                  : 'Confirmar cierre'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-2.5">
        {hayCuentas ? (
          <div className="flex flex-col gap-2" role="alert">
            <p className="font-semibold">No se puede cerrar la caja con cuentas abiertas.</p>
            <ul className="flex max-h-40 flex-col divide-y divide-[var(--lin)] overflow-y-auto border-y border-[var(--lin)] text-sm">
              {turno.cuentasAbiertas.map((c) => (
                <li key={c.id} className="py-1.5">
                  Cuenta N.º {c.numero}
                  {c.mesa ? ` · ${c.mesa}` : ''}
                </li>
              ))}
            </ul>
            <p className="text-sm text-[var(--sec)]">Cóbralas en el salón y vuelve a esta pantalla.</p>
          </div>
        ) : !arqueo ? (
          <>
            <ContadorDenominaciones
              compacto
              denominaciones={denominaciones}
              cantidades={cantidades}
              onCambio={(id, v) => setCantidades((previas) => ({ ...previas, [id]: v }))}
              disabled={enviando}
            />
            <p className="flex items-baseline justify-between gap-3 border-t border-[var(--linf)] pt-2">
              <span className="etiqueta texto-secundario">Total contado</span>
              <output className="cifras-lg" aria-live="polite">
                {formatoBs(total)}
              </output>
            </p>
          </>
        ) : (
          <>
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border-2 px-3 py-2"
              style={{ borderColor: ESTADO_ARQUEO[arqueo.estado].color }}
              role="status"
            >
              <div className="flex flex-col">
                <span className="titulo-md" style={{ color: ESTADO_ARQUEO[arqueo.estado].color }}>
                  {ESTADO_ARQUEO[arqueo.estado].texto}
                </span>
                <span className="text-xs text-[var(--sec)]">
                  {arqueo.dentroTolerancia ? 'Dentro' : 'Fuera'} de la tolerancia de {formatoBs(arqueo.tolerancia)}
                </span>
              </div>
              <span className="cifras-lg">{formatoConSigno(arqueo.diferencia)}</span>
            </div>

            <dl className="grid grid-cols-2 gap-2 rounded-md border border-[var(--lin)] bg-[var(--bg)] px-3 py-1.5 text-sm">
              <div className="flex flex-col">
                <dt className="etiqueta text-[var(--sec)]">Contado</dt>
                <dd className="cifras-md mt-0.5">{formatoBs(arqueo.contado)}</dd>
              </div>
              {arqueo.esperado !== undefined ? (
                <div className="flex flex-col">
                  <dt className="etiqueta text-[var(--sec)]">Esperado</dt>
                  <dd className="cifras-md mt-0.5">{formatoBs(arqueo.esperado)}</dd>
                </div>
              ) : null}
            </dl>

            {!arqueo.puedeCerrar ? (
              <p className="text-sm font-semibold text-[var(--ocupada)]" role="alert">
                La diferencia supera la tolerancia. Un encargado tiene que entrar con su usuario y cerrar este turno.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="flex flex-col gap-1 sm:col-span-5">
                  <CampoMonto
                    etiqueta="Fondo siguiente (Bs)"
                    valor={fondo}
                    onCambio={(v) => {
                      setFondo(v);
                      setErrorFondo('');
                    }}
                    mensajeError={errorFondo || undefined}
                    disabled={bloqueado}
                  />
                  <p className="text-xs text-[var(--sec)]" aria-live="polite">
                    Se retiran <strong className="cifras-sm text-[var(--txt)]">{formatoBs(Math.max(0, arqueo.contado - (fondo ?? 0)))}</strong>
                  </p>
                </div>
                <div className="sm:col-span-7">
                  <CampoTexto
                    etiqueta="Comentario (opcional)"
                    variante="textoLibre"
                    valor={comentario}
                    onCambio={(v) => setComentario(v.slice(0, MAX_COMENTARIO_CIERRE))}
                    maxLength={MAX_COMENTARIO_CIERRE}
                    autoComplete="off"
                    disabled={bloqueado}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </form>
    </Dialogo>
  );
}
