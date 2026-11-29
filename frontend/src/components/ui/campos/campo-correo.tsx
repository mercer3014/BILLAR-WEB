'use client';

import { Campo } from '@/components/ui/campo';
import { Icono } from '@/components/ui/icono';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoCorreo = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
  /** Ícono de sobre a la izquierda */
  conIcono?: boolean;
  autoFocus?: boolean;
  autoComplete?: 'username' | 'email' | 'off';
};

export function CampoCorreo(props: PropsCampoCorreo) {
  const { etiqueta, valor, onCambio, mensajeError, id, disabled, conIcono, autoFocus, autoComplete = 'email' } = props;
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
      autoComplete={autoComplete}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      autoFocus={autoFocus}
      placeholder="nombre@correo.com"
      adorno={conIcono ? <Icono nombre="correo" tamano={18} className="text-[var(--sec)]" /> : undefined}
      maxLength={campo.maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}