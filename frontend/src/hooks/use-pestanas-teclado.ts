'use client';

import { useCallback, type KeyboardEvent } from 'react';

/** Navegación con flechas en un `tablist` manual (APG Tabs). */
export function useFlechasPestanas<T extends string>(
  ids: readonly T[],
  activo: T,
  cambiar: (id: T) => void,
) {
  return useCallback(
    (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const indice = ids.indexOf(activo);
      if (indice < 0) return;
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const siguiente = ids[(indice + delta + ids.length) % ids.length]!;
      cambiar(siguiente);
    },
    [ids, activo, cambiar],
  );
}