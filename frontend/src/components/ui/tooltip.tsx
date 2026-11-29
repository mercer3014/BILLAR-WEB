'use client';

import type { ReactNode } from 'react';

type Props = {
  texto: string;
  children: ReactNode;
  className?: string;
};

/** Indicación breve al pasar o enfocar; no intercepta clics. */
export function Tooltip({ texto, children, className }: Props) {
  return (
    <span className={['group/tooltip relative inline-flex', className].filter(Boolean).join(' ')}>
      {children}
      <span
        role="tooltip"
        className={[
          'pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-50 -translate-x-1/2',
          'whitespace-nowrap rounded-[var(--radio-chico)] border border-[var(--lin)] bg-[var(--sup)] px-2 py-1',
          'text-xs font-semibold text-[var(--txt)] shadow-sm',
          'opacity-0 transition-opacity duration-150',
          'group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100',
        ].join(' ')}
      >
        {texto}
      </span>
    </span>
  );
}