'use client';

import { useEffect, useState } from 'react';

/** Un solo intervalo para toda la grilla del salón; devuelve «ahora» y la marca de montaje. */
export function useRelojGrilla(): { ahora: Date; montajeMs: number } {
  const [montajeMs] = useState(() => Date.now());
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return { ahora, montajeMs };
}