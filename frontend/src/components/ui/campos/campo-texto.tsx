'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoTexto = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  variante?: 'nombreCosa' | 'textoLibre';
  mensajeError?: string;
  id?: string;
  autoComplete?: string;
  disabled?: boolean;
  /** Límite real mostrado en HTML (p. ej. si el `onCambio` recorta aparte). */
  maxLength?: number;
};

export function CampoTexto({
  etiqueta,
  valor,
  onCambio,
  variante = 'nombreCosa',
  mensajeError,
  id,
  autoComplete,
  disabled,
  maxLength: maxLengthProp,
}: PropsCampoTexto) {
  const campo = useCampo(variante, valor, onCambio);
  const maxLength =
    maxLengthProp !== undefined ? Math.min(maxLengthProp, campo.maxLength) : campo.maxLength;

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      autoComplete={autoComplete}
      inputMode={campo.inputMode}
      maxLength={maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}