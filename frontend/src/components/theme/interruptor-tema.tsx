'use client';

import { Icono } from '@/components/ui/icono';
import { useTema } from '@/components/theme/proveedor-tema';

export function InterruptorTema() {
  const { tema, fijar } = useTema();

  return (
    <div
      className="flex border border-[var(--linf)]"
      role="group"
      aria-label="Tema de la interfaz"
    >
      <button
        type="button"
        className={[
          'flex min-h-[44px] min-w-[44px] items-center justify-center px-2',
          tema === 'oscuro' ? 'bg-[var(--ele)] text-[var(--txt)]' : 'text-[var(--sec)]',
        ].join(' ')}
        aria-pressed={tema === 'oscuro'}
        aria-label="Tema oscuro"
        onClick={() => fijar('oscuro')}
      >
        <Icono nombre="luna" tamano={16} />
      </button>
      <button
        type="button"
        className={[
          'flex min-h-[44px] min-w-[44px] items-center justify-center px-2',
          tema === 'claro' ? 'bg-[var(--ele)] text-[var(--txt)]' : 'text-[var(--sec)]',
        ].join(' ')}
        aria-pressed={tema === 'claro'}
        aria-label="Tema claro"
        onClick={() => fijar('claro')}
      >
        <Icono nombre="sol" tamano={16} accentuar />
      </button>
    </div>
  );
}