'use client';

import { useRef, useState, type FormEvent } from 'react';
import { MAX_MOTIVO, type MesaSalon } from '@taco/shared';
import { cuentaDeMesa } from '@/components/salon/acciones-mesa';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useInvalidarOperacion } from '@/hooks/use-cuenta';
import { traspasarSesion } from '@/services/cuentas.service';
import { formatoHora } from '@/utils/fecha';

const ID_FORMULARIO = 'formulario-traspaso';

type Props = {
  mesa: MesaSalon;
  /** Todas las mesas del salón; aquí se eligen las libres que cobran tiempo */
  mesas: MesaSalon[];
  onCerrar: () => void;
  alDevolverFoco: () => void;
};

export function DialogoTraspaso({ mesa, mesas, onCerrar, alDevolverFoco }: Props) {
  const invalidar = useInvalidarOperacion();
  const [destinoId, setDestinoId] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const libres = mesas.filter(
    (m) => m.id !== mesa.id && m.tipo.cobraTiempo && (m.estado === 'LIBRE' || m.estado === 'RESERVADA') && !cuentaDeMesa(m),
  );
  // La elegida puede ocuparse mientras se decide: deja de contar
  const destino = libres.find((m) => m.id === destinoId) ?? null;

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current || !destino || !mesa.partida) return;
    enCurso.current = true;
    setEnviando(true);
    try {
      await traspasarSesion(mesa.partida.sesionId, {
        mesaDestinoId: destino.id,
        ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
      });
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({
        titulo: `No se movió ${mesa.nombre}`,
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
      amplio={libres.length > 4}
      titulo={`Mover ${mesa.nombre}`}
      mensaje="La cuenta pasa a la otra mesa. El tiempo sigue corriendo con la tarifa con la que se abrió."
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
            disabled={enviando || !destino || !mesa.partida}
            aria-busy={enviando}
          >
            {enviando ? 'Moviendo…' : destino ? `Mover a ${destino.nombre}` : 'Mover'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-2.5">
        {libres.length === 0 ? (
          <p className="text-sm text-[var(--sec)]">No hay otra mesa libre en este momento.</p>
        ) : (
          <div
            className="grid max-h-[38dvh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4"
            role="group"
            aria-label="Mesa de destino"
          >
            {libres.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={m.id === destinoId}
                disabled={enviando}
                onClick={() => setDestinoId(m.id)}
                className={[
                  'flex min-h-[40px] flex-col items-center justify-center rounded-sm border border-[var(--linf)] px-2 py-1 text-sm font-semibold [@media(pointer:coarse)]:min-h-[44px]',
                  m.id === destinoId ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                ].join(' ')}
              >
                {m.nombre}
                {m.estado === 'RESERVADA' && m.reserva ? (
                  <span className="text-xs font-normal">Reservada {formatoHora(m.reserva.iniciaEn)}</span>
                ) : null}
              </button>
            ))}
          </div>
        )}
        <CampoTexto
          etiqueta="Motivo (opcional)"
          variante="textoLibre"
          valor={motivo}
          onCambio={(v) => setMotivo(v.slice(0, MAX_MOTIVO))}
          maxLength={MAX_MOTIVO}
          autoComplete="off"
          disabled={enviando}
        />
      </form>
    </Dialogo>
  );
}
