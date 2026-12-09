'use client';

import { useRef, useState, type FormEvent } from 'react';
import { MAX_MOTIVO } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';

const ID_FORMULARIO = 'formulario-motivo';

export type ModoDialogoMotivo = 'texto-libre' | 'opciones-quitar-item' | 'opciones-anular-cuenta' | 'solo-confirmar';

type OpcionRapida = { id: string; etiqueta: string; motivo: string; esOtro?: boolean };

const OPCIONES_QUITAR_ITEM: OpcionRapida[] = [
  { id: 'equivoque', etiqueta: 'Me equivoqué', motivo: 'Me equivoqué' },
  { id: 'cambio', etiqueta: 'El cliente cambió de pedido', motivo: 'El cliente cambió de pedido' },
  { id: 'agotado', etiqueta: 'Producto agotado o en mal estado', motivo: 'Producto agotado o en mal estado' },
  { id: 'otro', etiqueta: 'Otro…', motivo: '', esOtro: true },
];

const OPCIONES_ANULAR_CUENTA: OpcionRapida[] = [
  { id: 'error', etiqueta: 'Mesa abierta por error', motivo: 'Mesa abierta por error' },
  { id: 'se-fue', etiqueta: 'El cliente se fue sin consumir', motivo: 'El cliente se fue sin consumir' },
  { id: 'otro', etiqueta: 'Otro…', motivo: '', esOtro: true },
];

type Props = {
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  /** Título del aviso si el servidor responde con error */
  tituloError: string;
  modo?: ModoDialogoMotivo;
  /** Si resuelve, el diálogo ya cumplió: quien lo abrió lo cierra */
  onConfirmar: (motivo: string) => Promise<void>;
  onCerrar: () => void;
};

/** Confirmación centrada de una acción que exige motivo (anular una cuenta, rechazar un pago). */
export function DialogoMotivo({
  titulo,
  mensaje,
  textoConfirmar,
  tituloError,
  modo = 'texto-libre',
  onConfirmar,
  onCerrar,
}: Props) {
  const opciones =
    modo === 'opciones-quitar-item'
      ? OPCIONES_QUITAR_ITEM
      : modo === 'opciones-anular-cuenta'
        ? OPCIONES_ANULAR_CUENTA
        : null;
  const opcionInicial = opciones?.[0]?.id ?? 'otro';

  const [motivoLibre, setMotivoLibre] = useState('');
  const [opcionId, setOpcionId] = useState(opcionInicial);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const opcionActiva = opciones?.find((o) => o.id === opcionId);
  const pideTexto =
    modo === 'texto-libre' || (modo !== 'solo-confirmar' && Boolean(opcionActiva?.esOtro));

  const motivoEfectivo = (() => {
    if (modo === 'solo-confirmar') return 'Confirmación';
    if (modo === 'texto-libre') return motivoLibre.trim();
    if (opcionActiva?.esOtro) return motivoLibre.trim();
    return opcionActiva?.motivo ?? '';
  })();

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    if (motivoEfectivo.length < 3) {
      setError(pideTexto ? 'Escribe el motivo (mínimo 3 letras).' : 'Elige un motivo.');
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    try {
      await onConfirmar(motivoEfectivo);
    } catch (err) {
      await avisar({ titulo: tituloError, mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <Dialogo
      abierto
      titulo={titulo}
      mensaje={mensaje}
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
            Volver
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {textoConfirmar}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-3">
        {opciones ? (
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="sr-only">Motivo</legend>
            {opciones.map((o) => {
              const activo = opcionId === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  className={[
                    'min-h-[var(--control-h)] w-full rounded-sm border px-3 py-2 text-left text-sm font-semibold',
                    activo ? 'border-2 border-[var(--txt)] bg-[var(--ele)]' : 'border-[var(--linf)]',
                  ].join(' ')}
                  aria-pressed={activo}
                  disabled={enviando}
                  onClick={() => {
                    setOpcionId(o.id);
                    setError('');
                    if (!o.esOtro) setMotivoLibre('');
                  }}
                >
                  {o.etiqueta}
                </button>
              );
            })}
          </fieldset>
        ) : null}
        {pideTexto ? (
          <CampoTexto
            etiqueta={opciones ? 'Detalle' : 'Motivo'}
            variante="textoLibre"
            valor={motivoLibre}
            maxLength={MAX_MOTIVO}
            onCambio={(v) => {
              setMotivoLibre(v.slice(0, MAX_MOTIVO));
              setError('');
            }}
            mensajeError={error || undefined}
            autoComplete="off"
            disabled={enviando}
          />
        ) : error ? (
          <p className="text-sm text-[var(--excedida)]" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Dialogo>
  );
}