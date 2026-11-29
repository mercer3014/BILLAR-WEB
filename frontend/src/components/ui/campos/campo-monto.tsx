'use client';

import { useCallback } from 'react';
import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';
import { mostrarMontoCampo, parsearMontoCampo } from '@/utils/monto-campo';

type PropsCampoMonto = {
  etiqueta: string;
  valor: number | null;
  onCambio: (v: number | null) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
};

export function CampoMonto({ etiqueta, valor, onCambio, mensajeError, id, disabled }: PropsCampoMonto) {
  const texto = mostrarMontoCampo(valor);
  const textoACambio = useCallback(
    (siguiente: string) => onCambio(parsearMontoCampo(siguiente)),
    [onCambio],
  );
  const campo = useCampo('monto', texto, textoACambio);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={texto}
      disabled={disabled}
      inputMode="decimal"
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}