'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoCodigo = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
};

export function CampoCodigo(props: PropsCampoCodigo) {
  const { etiqueta, valor, onCambio, mensajeError, id, disabled } = props;
  const subirMayusculas = (v: string) => onCambio(v.toUpperCase());
  const campo = useCampo('codigo', valor, subirMayusculas);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor.toUpperCase()}
      disabled={disabled}
      autoCapitalize="characters"
      inputMode={campo.inputMode}
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}