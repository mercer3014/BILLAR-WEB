'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Insignia } from '@/components/ui/insignia';
import { Icono } from '@/components/ui/icono';
import { enlacesOperacion } from '@/constants/enlaces-nav';
import { useSesion } from '@/components/providers/contexto-sesion';
import { useResumenBarras } from '@/hooks/use-resumen-barras';
import { salir } from '@/services/auth.service';
import { inicialesUsuario } from '@/utils/iniciales';

export function BarraLateral() {
  const ruta = usePathname();
  const { usuario } = useSesion();
  const mesasEnUso = useResumenBarras()?.metricas.mesasEnUso ?? 0;
  const router = useRouter();
  const queryClient = useQueryClient();
  const iniciales = inicialesUsuario(usuario.usuario.nombre);

  const cerrarSesion = async () => {
    try {
      await salir();
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/ingreso');
    } catch {
      router.replace('/ingreso');
    }
  };

  return (
    <nav
      className="hidden w-[88px] shrink-0 flex-col overflow-y-auto border-r border-[var(--lin)] bg-[var(--sup)] lg:sticky lg:top-0 lg:flex lg:h-dvh"
      aria-label="Navegación principal"
    >
      <div className="flex h-[72px] flex-col items-center justify-center gap-0.5 border-b border-[var(--lin)]">
        <Insignia numero="8" color="#0b0b0b" tamano="md" />
        <span className="etiqueta tracking-[0.2em]">TACO</span>
      </div>
      {enlacesOperacion.map((enlace) => {
        const activo = ruta === enlace.href || (ruta?.startsWith(`${enlace.href}/`) ?? false);
        return (
          <Link
            key={enlace.href}
            href={enlace.href}
            className={[
              'relative flex h-[72px] flex-col items-center justify-center gap-1.5 text-xs',
              activo
                ? 'bg-[var(--ele)] font-semibold text-[var(--txt)] before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-[var(--neon)] before:content-[""]'
                : 'text-[var(--sec)]',
            ].join(' ')}
            aria-current={activo ? 'page' : undefined}
          >
            <Icono nombre={enlace.icono} tamano={26} accentuar={activo} />
            <span>{enlace.etiqueta}</span>
            {enlace.href === '/salon' && mesasEnUso > 0 ? (
              <span className="absolute right-3 top-2.5 min-w-4 bg-[var(--ocupada)] px-0.5 text-center text-[10px] font-bold leading-4 text-[var(--bg)]">
                {mesasEnUso}
                <span className="sr-only"> mesas en uso</span>
              </span>
            ) : null}
          </Link>
        );
      })}
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-2.5 border-t border-[var(--lin)] py-3">
        <div
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--txt)] text-sm font-bold text-[var(--bg)]"
          title={usuario.usuario.nombre}
        >
          {iniciales}
        </div>
        <button
          type="button"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center"
          aria-label="Salir"
          onClick={() => void cerrarSesion()}
        >
          <Icono nombre="salir" tamano={22} className="text-[var(--sec)]" />
        </button>
      </div>
    </nav>
  );
}