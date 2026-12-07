'use client';

import { Icono } from '@/components/ui/icono';
import { useTema } from '@/components/theme/proveedor-tema';

export function InterruptorTema() {
  const { tema, fijar } = useTema();
  const oscuro = tema === 'oscuro';

  return (
    <button
      type="button"
      className="flex h-9 w-9 items-center justify-center rounded-full [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 border border-[var(--lin)] text-[var(--sec)] hover:border-[var(--linf)] hover:text-[var(--txt)]"
      aria-label={oscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      onClick={() => fijar(oscuro ? 'claro' : 'oscuro')}
    >
      <span
        key={tema}
        className="flex items-center justify-center motion-safe:animate-[girar-tema_0.25s_ease-out]"
      >
        {oscuro ? (
          <Icono nombre="sol" tamano={18} accentuar aria-hidden />
        ) : (
          <Icono nombre="luna" tamano={18} aria-hidden />
        )}
      </span>
    </button>
  );
}