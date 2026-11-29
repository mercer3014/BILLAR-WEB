'use client';

import { useEffect, useState } from 'react';

/**
 * Texto de reloj que solo se calcula en el navegador (en el servidor devuelve '').
 * Evita errores de hidratación: el servidor y el navegador nunca dibujan horas distintas.
 */
export function useReloj(formatear: (ahora: Date) => string, cadaMs = 30_000): string {
  const [texto, setTexto] = useState('');
  useEffect(() => {
    const actualizar = () => setTexto(formatear(new Date()));
    actualizar();
    const id = setInterval(actualizar, cadaMs);
    return () => clearInterval(id);
  }, [formatear, cadaMs]);
  return texto;
}
