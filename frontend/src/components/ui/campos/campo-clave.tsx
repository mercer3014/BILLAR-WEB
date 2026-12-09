'use client';

import { useState } from 'react';
import { Campo } from '@/components/ui/campo';
import { Icono } from '@/components/ui/icono';

type PropsCampoClave = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
  autoComplete?: 'current-password' | 'new-password';
  /** Ícono de candado a la izquierda */
  conIcono?: boolean;
};

export function CampoClave({
  etiqueta,
  valor,
  onCambio,
  mensajeError,
  id,
  disabled,
  autoComplete = 'current-password',
  conIcono,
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
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      maxLength={128}
      onChange={(e) => onCambio(e.target.value.slice(0, 128))}
      adorno={conIcono ? <Icono nombre="candado" tamano={18} className="text-[var(--sec)]" /> : undefined}
      adornoFinal={
        <button
          type="button"
          className="-mr-3 flex min-h-[var(--control-h)] min-w-[var(--control-h)] shrink-0 items-center justify-center text-[var(--sec)] hover:text-[var(--txt)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={disabled}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          <Icono nombre={visible ? 'ojo-tachado' : 'ojo'} tamano={20} />
        </button>
      }
    />
  );
}
