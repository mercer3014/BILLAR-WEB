'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoTelefono = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
};

export function CampoTelefono(props: PropsCampoTelefono) {
  const { etiqueta, valor, onCambio, mensajeError, id, disabled } = props;
  const campo = useCampo('telefono', valor, onCambio);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}