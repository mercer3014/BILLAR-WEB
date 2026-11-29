'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icono } from '@/components/ui/icono';
import { enlacesOperacion } from '@/components/estructura/enlaces-nav';

/** Navegación inferior en teléfonos (< 1024 px). */
export function BarraInferior() {
  const ruta = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[var(--lin)] bg-[var(--sup)] lg:hidden"
      aria-label="Navegación principal"
    >
      {enlacesOperacion.map((enlace) => {
        const activo = ruta === enlace.href || (ruta?.startsWith(`${enlace.href}/`) ?? false);
        return (
          <Link
            key={enlace.href}
            href={enlace.href}
            className={[
              'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px]',
              activo ? 'font-semibold text-[var(--txt)]' : 'text-[var(--sec)]',
            ].join(' ')}
            aria-current={activo ? 'page' : undefined}
          >
            <Icono nombre={enlace.icono} tamano={22} accentuar={activo} />
            <span>{enlace.etiqueta}</span>
          </Link>
        );
      })}
    </nav>
  );
}