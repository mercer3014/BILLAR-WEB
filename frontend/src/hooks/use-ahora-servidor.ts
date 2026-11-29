'use client';

import { useEffect, useMemo, useState } from 'react';
import { offsetServidorMs } from '@/utils/salon-vista';

/** Reloj alineado con el servidor; se recalcula cuando cambia `ahoraServidorIso`. */
export function useAhoraServidor(ahoraServidorIso: string | undefined): Date {
  const offsetMs = useMemo(
    () => (ahoraServidorIso ? offsetServidorMs(ahoraServidorIso) : 0),
    [ahoraServidorIso],
  );
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setAhora(new Date(Date.now() + offsetMs));
    }, 1000);
    return () => window.clearInterval(id);
  }, [offsetMs]);

  return ahora;
}