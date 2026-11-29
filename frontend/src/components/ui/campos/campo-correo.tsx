'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoCorreo = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
};

export function CampoCorreo(props: PropsCampoCorreo) {
  const { etiqueta, valor, onCambio, mensajeError, id, disabled } = props;
  const campo = useCampo('correo', valor, onCambio);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      type="email"
      inputMode="email"
      autoComplete="email"
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}