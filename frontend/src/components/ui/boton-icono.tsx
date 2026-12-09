'use client';

import type { ButtonHTMLAttributes } from 'react';
import { Icono, type NombreIcono } from '@/components/ui/icono';
import { Tooltip } from '@/components/ui/tooltip';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  icono: NombreIcono;
  etiqueta: string;
  peligro?: boolean;
  tamano?: number;
};

const CLASE_BASE = [
  'inline-flex h-[var(--control-h)] w-[var(--control-h)] shrink-0 items-center justify-center',
  'rounded-sm border border-transparent',
  'text-[var(--sec)] transition-colors duration-150',
  'hover:bg-[var(--ele)] hover:text-[var(--txt)] hover:border-[var(--linf)]',
  'active:scale-[0.97] motion-reduce:active:scale-100',
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pano)]',
  'disabled:cursor-not-allowed disabled:opacity-50',
].join(' ');

const CLASE_PELIGRO = [
  'hover:text-[var(--peligro)] hover:bg-[var(--peligro-suave)] hover:border-[var(--peligro)]',
].join(' ');

/** Botón de acción compacto con ícono, tooltip y etiqueta accesible. */
export function BotonIcono({
  icono,
  etiqueta,
  peligro,
  tamano = 18,
  className = '',
  type = 'button',
  ...rest
}: Props) {
  return (
    <Tooltip texto={etiqueta}>
      <button
        type={type}
        aria-label={etiqueta}
        className={[CLASE_BASE, peligro ? CLASE_PELIGRO : '', className].filter(Boolean).join(' ')}
        {...rest}
      >
        <Icono nombre={icono} tamano={tamano} />
      </button>
    </Tooltip>
  );
}