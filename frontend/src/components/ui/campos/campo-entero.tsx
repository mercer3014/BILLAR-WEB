'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoEntero = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
  maxLength?: number;
};

export function CampoEntero(props: PropsCampoEntero) {
  const { etiqueta, valor, onCambio, mensajeError, id, disabled, maxLength: maxLengthProp } = props;
  const campo = useCampo('entero', valor, onCambio);
  const maxLength =
    maxLengthProp !== undefined ? Math.min(maxLengthProp, campo.maxLength) : campo.maxLength;

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}