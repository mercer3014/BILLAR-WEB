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
}: PropsCampoTexto) {
  const campo = useCampo(variante, valor, onCambio);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      autoComplete={autoComplete}
      inputMode={campo.inputMode}
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}