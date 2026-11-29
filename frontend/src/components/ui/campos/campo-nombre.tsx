'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoNombre = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  autoComplete?: string;
  disabled?: boolean;
};

export function CampoNombre(props: PropsCampoNombre) {
  const { etiqueta, valor, onCambio, mensajeError, id, autoComplete, disabled } = props;
  const campo = useCampo('nombrePersona', valor, onCambio);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      autoComplete={autoComplete}
      autoCapitalize="words"
      inputMode={campo.inputMode}
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}