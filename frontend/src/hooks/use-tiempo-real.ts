'use client';

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { origenServidor } from '@/services/api';

/**
 * Avisa cuando llega alguno de los eventos en vivo de la sucursal, y al reconectar.
 * `sucursalId` fuerza un socket nuevo al cambiar de sucursal. Devuelve true si se cortó la conexión.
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
  const clave = eventos.join(',');

  useEffect(() => {
    const socket = io(`${origenServidor()}/tiempo-real`, { withCredentials: true, autoConnect: true });
    const avisar = () => manejador.current();
    socket.on('connect', () => {
      setSinConexion(false);
      // Lo que cambió mientras no había conexión
      avisar();
    });
    socket.on('disconnect', () => setSinConexion(true));
    for (const evento of clave.split(',')) socket.on(evento, avisar);

    return () => {
      socket.off();
      socket.disconnect();
    };
  }, [clave, sucursalId]);

  return sinConexion;
}
