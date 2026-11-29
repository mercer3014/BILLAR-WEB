'use client';

import { useCallback, type ChangeEvent, type ClipboardEvent } from 'react';
import { CAMPOS, filtrarCampo, type TipoCampo } from '@taco/shared';

export function useCampo(
  tipo: TipoCampo,
  valor: string,
  onCambio: (siguiente: string) => void,
) {
  const regla = CAMPOS[tipo];

  const aplicarTexto = useCallback(
    (entrada: string, cursorAntes: number | null) => {
      const siguiente = filtrarCampo(tipo, entrada);
      onCambio(siguiente);
      if (cursorAntes !== null && typeof document !== 'undefined') {
        const el = document.activeElement;
        if (el instanceof HTMLInputElement) {
          // El cursor queda justo después de lo válido que había antes de él:
          // si se teclea una letra en un campo numérico, el cursor no se mueve.
          const validoAntesDelCursor = filtrarCampo(tipo, entrada.slice(0, cursorAntes)).length;
          const pos = Math.max(0, Math.min(validoAntesDelCursor, siguiente.length));
          requestAnimationFrame(() => {
            try {
              el.setSelectionRange(pos, pos);
            } catch {
              /* input sin selección */
            }
          });
        }
      }
    },
    [tipo, onCambio],
  );

  const manejarCambio = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const cursor = e.target.selectionStart;
      aplicarTexto(e.target.value, cursor);
    },
    [aplicarTexto],
  );

  const manejarPegado = useCallback(
    (e: ClipboardEvent<HTMLInputElement>) => {
      const inicio = e.currentTarget.selectionStart;
      const fin = e.currentTarget.selectionEnd;
      if (inicio === null || fin === null) return;
      e.preventDefault();
      const pegado = e.clipboardData.getData('text');
      const mezcla = valor.slice(0, inicio) + pegado + valor.slice(fin);
      aplicarTexto(mezcla, inicio + pegado.length);
    },
    [aplicarTexto, valor],
  );

  return {
    inputMode: regla.inputMode as React.HTMLAttributes<HTMLInputElement>['inputMode'],
    maxLength: regla.max,
    manejarCambio,
    manejarPegado,
  };
}