'use client';

import { useRef, useState, type FormEvent } from 'react';
import { MAX_MOTIVO } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';

const ID_FORMULARIO = 'formulario-motivo';

type Props = {
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  /** Título del aviso si el servidor responde con error */
  tituloError: string;
  /** Si resuelve, el diálogo ya cumplió: quien lo abrió lo cierra */
  onConfirmar: (motivo: string) => Promise<void>;
  onCerrar: () => void;
};

/** Confirmación centrada de una acción que exige motivo (anular una cuenta, rechazar un pago). */
export function DialogoMotivo({ titulo, mensaje, textoConfirmar, tituloError, onConfirmar, onCerrar }: Props) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const limpio = motivo.trim();
    if (limpio.length < 3) {
      setError('Escribe el motivo (mínimo 3 letras).');
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    try {
      await onConfirmar(limpio);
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
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)}>
        <CampoTexto
          etiqueta="Motivo"
          variante="textoLibre"
          valor={motivo}
          maxLength={MAX_MOTIVO}
          onCambio={(v) => {
            setMotivo(v.slice(0, MAX_MOTIVO));
            setError('');
          }}
          mensajeError={error || undefined}
          autoComplete="off"
          disabled={enviando}
        />
      </form>
    </Dialogo>
  );
}
