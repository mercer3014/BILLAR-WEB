'use client';

import { useState, type FormEvent } from 'react';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { registrarDispositivo } from '@/services/dispositivos.service';

const ID_FORMULARIO = 'formulario-registrar-equipo';

/** Registra este navegador en la sucursal actual para el ingreso con PIN. */
export function DialogoRegistrarEquipo({
  abierto,
  sucursalNombre,
  onCerrar,
  alDevolverFoco,
}: {
  abierto: boolean;
  sucursalNombre: string;
  onCerrar: () => void;
  alDevolverFoco: () => void;
}) {
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cerrar = () => {
    setError('');
    onCerrar();
  };

  const registrar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enviando) return;
    const limpio = nombre.trim();
    if (!limpio) {
      setError('Escribe un nombre para este equipo.');
      return;
    }
    setEnviando(true);
    try {
      await registrarDispositivo({ nombre: limpio, tipo: 'TABLET' });
      setNombre('');
      cerrar();
      await avisar({
        titulo: 'Equipo registrado',
        mensaje: 'Este navegador ya puede mostrar la pantalla de ingreso con PIN.',
      });
    } catch (err) {
      await avisar({
        titulo: 'No se registró',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialogo
      abierto={abierto}
      titulo="Registrar este equipo"
      mensaje={`Este navegador quedará habilitado para el ingreso con PIN en ${sucursalNombre}.`}
      onCerrar={cerrar}
      alDevolverFoco={alDevolverFoco}
      acciones={
        <>
          <Boton variante="fantasma" onClick={cerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Registrando…' : 'Registrar'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void registrar(e)}>
        <CampoTexto
          etiqueta="Nombre del equipo"
          valor={nombre}
          onCambio={(v) => {
            setNombre(v);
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
