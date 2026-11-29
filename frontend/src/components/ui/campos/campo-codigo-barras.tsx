'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoCodigoBarras = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
};

export function CampoCodigoBarras(props: PropsCampoCodigoBarras) {
  const { etiqueta, valor, onCambio, mensajeError, id, disabled } = props;
  const campo = useCampo('codigoBarras', valor, onCambio);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}