'use client';

import { useState } from 'react';
import { Campo } from '@/components/ui/campo';

type PropsCampoClave = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
  autoComplete?: 'current-password' | 'new-password';
};

export function CampoClave({
  etiqueta,
  valor,
  onCambio,
  mensajeError,
  id,
  disabled,
  autoComplete = 'current-password',
}: PropsCampoClave) {
  const [visible, setVisible] = useState(false);

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      type={visible ? 'text' : 'password'}
      autoComplete={autoComplete}
      maxLength={128}
      onChange={(e) => onCambio(e.target.value.slice(0, 128))}
      adorno={
        <button
          type="button"
          className="shrink-0 px-1 text-sm font-semibold text-[var(--sec)] underline-offset-2 hover:underline"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      }
    />
  );
}