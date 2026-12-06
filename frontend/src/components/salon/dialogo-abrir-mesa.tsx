'use client';

import { useRef, useState, type FormEvent } from 'react';
import { MAX_JUGADORES, MAX_MINUTOS_CONTRATADOS, type MesaSalon } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoEntero } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useInvalidarOperacion } from '@/hooks/use-cuenta';
import { ErrorApiCliente } from '@/services/api';
import { abrirMesa, crearCuenta } from '@/services/cuentas.service';
import { formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-abrir-mesa';
const MINUTOS_RAPIDOS = [30, 60, 90, 120];

type Props = {
  mesa: MesaSalon;
  onCerrar: () => void;
  /** Mesa de solo consumo: tras crear la cuenta se sigue con el consumo */
  onCuentaCreada: (cuentaId: string) => void;
  alDevolverFoco: () => void;
};

export function DialogoAbrirMesa({ mesa, onCerrar, onCuentaCreada, alDevolverFoco }: Props) {
  const invalidar = useInvalidarOperacion();
  const [modalidad, setModalidad] = useState<'LIBRE' | 'FIJO'>('LIBRE');
  const [minutos, setMinutos] = useState('60');
  const reservaActiva = mesa.estado === 'RESERVADA' ? mesa.reserva : null;
  const [jugadores, setJugadores] = useState(
    reservaActiva?.personas ? String(reservaActiva.personas) : '2',
  );
  const [errores, setErrores] = useState<{ minutos?: string; jugadores?: string }>({});
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);
  const conTiempo = mesa.tipo.cobraTiempo;

  const partes = [
    conTiempo ? 'Elige cómo se cobrará el tiempo.' : 'Esta mesa no cobra tiempo: se abre una cuenta de consumo.',
    conTiempo && mesa.precioHoraActual != null ? `Ahora ${formatoBs(mesa.precioHoraActual)} la hora.` : '',
    mesa.reserva && mesa.estado === 'RESERVADA'
      ? `Reservada a las ${formatoHora(mesa.reserva.iniciaEn)} para ${mesa.reserva.contacto}.`
      : '',
  ];

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;

    const nMinutos = Number(minutos);
    const nJugadores = jugadores ? Number(jugadores) : null;
    const nuevos: typeof errores = {};
    if (conTiempo && modalidad === 'FIJO' && !(nMinutos >= 1 && nMinutos <= MAX_MINUTOS_CONTRATADOS)) {
      nuevos.minutos = `Entre 1 y ${MAX_MINUTOS_CONTRATADOS} minutos.`;
    }
    if (conTiempo && nJugadores !== null && !(nJugadores >= 1 && nJugadores <= MAX_JUGADORES)) {
      nuevos.jugadores = `Entre 1 y ${MAX_JUGADORES} jugadores.`;
    }
    setErrores(nuevos);
    if (nuevos.minutos || nuevos.jugadores) return;

    enCurso.current = true;
    setEnviando(true);
    try {
      if (conTiempo) {
        await abrirMesa(mesa.id, {
          modalidad,
          minutosContratados: modalidad === 'FIJO' ? nMinutos : null,
          jugadores: nJugadores,
          ...(reservaActiva ? { reservaId: reservaActiva.id } : {}),
        });
        invalidar();
        onCerrar();
      } else {
        const creada = await crearCuenta({
          mesaId: mesa.id,
          ...(reservaActiva ? { reservaId: reservaActiva.id } : {}),
        });
        invalidar();
        onCuentaCreada(creada.cuentaId);
      }
    } catch (err) {
      invalidar();
      // Otro equipo llegó primero: este diálogo ya no tiene sentido
      if (err instanceof ErrorApiCliente && err.codigo === 'MESA_OCUPADA') onCerrar();
      await avisar({
        titulo: `No se abrió ${mesa.nombre}`,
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
      titulo={`Abrir ${mesa.nombre}`}
      mensaje={partes.filter(Boolean).join(' ')}
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      alDevolverFoco={alDevolverFoco}
      acciones={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Abriendo…' : 'Abrir'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-2.5">
        {conTiempo ? (
          <>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modalidad">
              <Opcion activa={modalidad === 'LIBRE'} onClick={() => setModalidad('LIBRE')}>
                Tiempo libre
              </Opcion>
              <Opcion activa={modalidad === 'FIJO'} onClick={() => setModalidad('FIJO')}>
                Por minutos
              </Opcion>
            </div>
            {modalidad === 'FIJO' ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <CampoEntero
                    etiqueta="Minutos"
                    valor={minutos}
                    onCambio={setMinutos}
                    mensajeError={errores.minutos}
                    disabled={enviando}
                  />
                </div>
                <div className="sm:col-span-6">
                  <CampoEntero
                    etiqueta="Jugadores"
                    valor={jugadores}
                    onCambio={setJugadores}
                    mensajeError={errores.jugadores}
                    disabled={enviando}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:col-span-12 sm:grid-cols-4" role="group" aria-label="Minutos frecuentes">
                  {MINUTOS_RAPIDOS.map((m) => (
                    <Opcion key={m} activa={Number(minutos) === m} onClick={() => setMinutos(String(m))}>
                      {m} min
                    </Opcion>
                  ))}
                </div>
              </div>
            ) : (
              <CampoEntero
                etiqueta="Jugadores"
                valor={jugadores}
                onCambio={setJugadores}
                mensajeError={errores.jugadores}
                disabled={enviando}
              />
            )}
          </>
        ) : null}
      </form>
    </Dialogo>
  );
}

function Opcion({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={[
        'min-h-[40px] rounded-sm border border-[var(--linf)] px-2 text-sm font-semibold [@media(pointer:coarse)]:min-h-[44px]',
        activa ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
