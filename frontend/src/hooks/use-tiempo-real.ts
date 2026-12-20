'use client';

import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { origenServidor } from '@/services/api';

type EntradaPool = {
  socket: Socket;
  suscriptores: number;
  tuvoDesconexion: boolean;
  oyentesEstado: Set<(sinConexion: boolean) => void>;
};

const poolSockets = new Map<string, EntradaPool>();

function obtenerEntrada(claveSucursal: string): EntradaPool {
  const existente = poolSockets.get(claveSucursal);
  if (existente) {
    existente.suscriptores += 1;
    return existente;
  }

  const socket = io(`${origenServidor()}/tiempo-real`, { withCredentials: true, autoConnect: true });
  const entrada: EntradaPool = {
    socket,
    suscriptores: 1,
    tuvoDesconexion: false,
    oyentesEstado: new Set(),
  };

  socket.on('connect', () => {
    for (const cb of entrada.oyentesEstado) cb(false);
  });
  socket.on('disconnect', () => {
    entrada.tuvoDesconexion = true;
    for (const cb of entrada.oyentesEstado) cb(true);
  });

  poolSockets.set(claveSucursal, entrada);
  return entrada;
}

function liberarEntrada(claveSucursal: string): void {
  const entrada = poolSockets.get(claveSucursal);
  if (!entrada) return;
  entrada.suscriptores -= 1;
  if (entrada.suscriptores <= 0) {
    entrada.socket.off();
    entrada.socket.disconnect();
    poolSockets.delete(claveSucursal);
  }
}

/**
 * Comparte una única conexión Socket.IO por sucursal entre todos los hooks montados.
 * Solo dispara `alCambiar` al reconectar (si hubo un corte previo), evitando dobles fetch al montar.
 */
export function useTiempoReal(
  eventos: readonly string[],
  alCambiar: () => void,
  sucursalId: string | undefined,
): boolean {
  const [sinConexion, setSinConexion] = useState(false);
  const manejador = useRef(alCambiar);
  useEffect(() => {
    manejador.current = alCambiar;
  }, [alCambiar]);
  // La lista suele crearse en cada render: se compara por su contenido
  const claveEventos = eventos.join(',');

  useEffect(() => {
    const claveSucursal = sucursalId ?? '__default__';
    const entrada = obtenerEntrada(claveSucursal);
    const { socket } = entrada;

    const alConectar = () => {
      // Solo refrescar si realmente hubo una desconexión previa
      if (entrada.tuvoDesconexion) {
        entrada.tuvoDesconexion = false;
        manejador.current();
      }
    };
    const avisar = () => manejador.current();

    entrada.oyentesEstado.add(setSinConexion);
    socket.on('connect', alConectar);

    const listaEventos = claveEventos.split(',').filter(Boolean);
    for (const evento of listaEventos) socket.on(evento, avisar);

    return () => {
      entrada.oyentesEstado.delete(setSinConexion);
      socket.off('connect', alConectar);
      for (const evento of listaEventos) socket.off(evento, avisar);
      liberarEntrada(claveSucursal);
    };
  }, [claveEventos, sucursalId]);

  return sinConexion;
}
