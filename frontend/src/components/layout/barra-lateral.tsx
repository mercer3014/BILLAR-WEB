'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Tooltip } from 'radix-ui';
import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { Insignia } from '@/components/ui/insignia';
import { confirmarCerrarSesion } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { esRutaActiva, gruposVisiblesPara } from '@/constants/enlaces-nav';
import { useSesion } from '@/components/providers/contexto-sesion';
import { useResumenBarras } from '@/hooks/use-resumen-barras';
import { salir } from '@/services/auth.service';
import { inicialesUsuario } from '@/utils/iniciales';

const CLAVE_MODO_NAV = 'taco.nav.modo';
type ModoBarra = 'expandido' | 'compacto';

const oyentesModo = new Set<() => void>();

function leerModoBarra(): ModoBarra {
  try {
    const guardado = localStorage.getItem(CLAVE_MODO_NAV);
    if (guardado === 'expandido' || guardado === 'compacto') return guardado;
  } catch {
    /* sin almacenamiento */
  }
  if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1440px)').matches) {
    return 'expandido';
  }
  return 'compacto';
}

function suscribirModoBarra(oyente: () => void): () => void {
  oyentesModo.add(oyente);
  const mq = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1440px)') : null;
  const alCambiarAncho = () => {
    try {
      if (localStorage.getItem(CLAVE_MODO_NAV)) return;
    } catch {
      /* sin almacenamiento */
    }
    oyente();
  };
  const alCambiarStorage = (e: StorageEvent) => {
    if (e.key === CLAVE_MODO_NAV) oyente();
  };
  mq?.addEventListener('change', alCambiarAncho);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', alCambiarStorage);
  }
  return () => {
    oyentesModo.delete(oyente);
    mq?.removeEventListener('change', alCambiarAncho);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', alCambiarStorage);
    }
  };
}

function useModoBarraLateral(): [ModoBarra, () => void] {
  const modo = useSyncExternalStore(suscribirModoBarra, leerModoBarra, () => 'compacto' as ModoBarra);
  const alternar = () => {
    const siguiente: ModoBarra = modo === 'expandido' ? 'compacto' : 'expandido';
    try {
      localStorage.setItem(CLAVE_MODO_NAV, siguiente);
    } catch {
      /* sin almacenamiento */
    }
    oyentesModo.forEach((o) => o());
  };
  return [modo, alternar];
}

function TooltipLateral({
  texto,
  activo,
  children,
}: {
  texto: string;
  activo: boolean;
  children: ReactNode;
}) {
  if (!activo) return <>{children}</>;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={8}
          className="z-50 whitespace-nowrap rounded-[var(--radio-chico)] border border-[var(--linf)] bg-[var(--sup)] px-2.5 py-1.5 text-xs font-semibold text-[var(--txt)] shadow-sm"
        >
          {texto}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function BarraLateral() {
  const ruta = usePathname();
  const { usuario } = useSesion();
  const mesasEnUso = useResumenBarras()?.metricas.mesasEnUso ?? 0;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [modo, alternarModo] = useModoBarraLateral();
  const expandido = modo === 'expandido';

  const grupos = useMemo(() => gruposVisiblesPara(usuario), [usuario]);
  const iniciales = inicialesUsuario(usuario.usuario.nombre);
  const nombreSucursal = usuario.sucursal?.nombre ?? 'Sin sucursal';
  const puedeCambiarSucursal =
    usuario.usuario.esPropietario || usuario.sucursalesDisponibles.some((s) => s.id !== usuario.sucursal?.id);

  const cerrarSesion = async () => {
    if (!(await confirmarCerrarSesion())) return;
    try {
      await salir();
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/ingreso');
    } catch {
      router.replace('/ingreso');
    }
  };

  return (
    <Tooltip.Provider delayDuration={200} skipDelayDuration={100}>
      <nav
        className={[
          'hidden shrink-0 flex-col border-r border-[var(--lin)] bg-[var(--sup)] lg:sticky lg:top-0 lg:flex lg:h-dvh',
          'motion-safe:transition-[width] motion-safe:duration-150',
          expandido ? 'w-[220px]' : 'w-[88px]',
        ].join(' ')}
        aria-label="Navegación principal"
      >
        {/* Encabezado de marca + botón de contraer/expandir */}
        <div
          className={[
            'flex shrink-0 border-b border-[var(--lin)]',
            expandido
              ? 'h-[64px] items-center justify-between px-3.5'
              : 'flex-col items-center justify-center gap-1 py-2.5',
          ].join(' ')}
        >
          <Link
            href="/salon"
            className={[
              'flex min-h-[44px] items-center gap-2.5 rounded-[var(--radio-chico)]',
              expandido ? 'px-1' : 'flex-col justify-center gap-0.5',
            ].join(' ')}
            aria-label="Ir al salón"
          >
            <Insignia numero="8" color="#0b0b0b" tamano="md" />
            <span className="etiqueta tracking-[0.2em]">TACO</span>
          </Link>

          <TooltipLateral texto="Expandir menú" activo={!expandido}>
            <button
              type="button"
              onClick={alternarModo}
              aria-label={expandido ? 'Contraer menú lateral' : 'Expandir menú lateral'}
              aria-expanded={expandido}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radio-chico)] text-[var(--sec)] hover:bg-[var(--ele)] hover:text-[var(--txt)]"
            >
              <Icono nombre={expandido ? 'panel-contraer' : 'panel-expandir'} tamano={20} />
            </button>
          </TooltipLateral>
        </div>

        {/* Lista de grupos con scroll interno propio */}
        <div className="sin-barra-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain py-2">
          {grupos.map((grupo, idx) => (
            <div key={grupo.id} role="group" aria-labelledby={`nav-grupo-${grupo.id}`}>
              {expandido ? (
                <p
                  id={`nav-grupo-${grupo.id}`}
                  className={[
                    'etiqueta px-4 pb-1 text-[11px] text-[var(--sec)]',
                    idx === 0 ? 'pt-1' : 'mt-2 border-t border-[var(--lin)] pt-3',
                  ].join(' ')}
                >
                  {grupo.etiqueta}
                </p>
              ) : (
                <>
                  <span id={`nav-grupo-${grupo.id}`} className="sr-only">
                    {grupo.etiqueta}
                  </span>
                  {idx > 0 ? <div role="separator" className="mx-3 my-2 h-px bg-[var(--lin)]" /> : null}
                </>
              )}

              <ul className="flex flex-col">
                {grupo.enlaces.map((enlace) => {
                  const activo = esRutaActiva(ruta, enlace.href);
                  const esSalonConMesas = enlace.href === '/salon' && mesasEnUso > 0;
                  return (
                    <li key={enlace.href}>
                      <TooltipLateral texto={enlace.etiqueta} activo={!expandido}>
                        <Link
                          href={enlace.href}
                          aria-current={activo ? 'page' : undefined}
                          aria-label={!expandido ? enlace.etiqueta : undefined}
                          className={[
                            'relative flex min-h-[44px] items-center transition-colors duration-100',
                            expandido ? 'gap-3 px-4 py-2 text-sm' : 'h-[52px] justify-center px-2',
                            activo
                              ? 'bg-[var(--neon)] font-semibold text-[var(--bg)] [&_svg_*]:!stroke-current'
                              : 'text-[var(--sec)] hover:bg-[var(--ele)]/60 hover:text-[var(--txt)]',
                          ].join(' ')}
                        >
                          <Icono nombre={enlace.icono} tamano={expandido ? 20 : 24} accentuar={activo} />
                          {expandido ? <span className="min-w-0 flex-1 truncate">{enlace.etiqueta}</span> : null}
                          {esSalonConMesas ? (
                            <span
                              className={[
                                'min-w-4 bg-[var(--ocupada)] px-1 text-center text-[10px] font-bold leading-4 text-[var(--bg)]',
                                expandido ? 'shrink-0' : 'absolute right-3 top-2',
                              ].join(' ')}
                            >
                              {mesasEnUso}
                              <span className="sr-only"> mesas en uso</span>
                            </span>
                          ) : null}
                        </Link>
                      </TooltipLateral>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Sucursal activa: vuelve al lobby para cambiar (como «Cambiar empresa» del sistema contable) */}
        {puedeCambiarSucursal ? (
          <div className={['shrink-0 border-t border-[var(--lin)]', expandido ? 'px-2 py-2' : 'flex justify-center py-2'].join(' ')}>
            <TooltipLateral texto={`${nombreSucursal} · Cambiar sucursal`} activo={!expandido}>
              <Link
                href="/sucursales"
                aria-label={`Sucursal ${nombreSucursal}. Cambiar sucursal`}
                className={[
                  'flex min-h-[44px] items-center gap-2.5 rounded-[var(--radio-chico)] bg-[var(--ele)] text-left transition-colors hover:bg-[color-mix(in_srgb,var(--neon)_14%,var(--ele))]',
                  expandido ? 'w-full px-3 py-2' : 'w-11 justify-center',
                ].join(' ')}
              >
                <Icono nombre="tienda" tamano={18} className="shrink-0" />
                {expandido ? (
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-xs font-semibold text-[var(--txt)]">{nombreSucursal}</span>
                    <span className="block text-[11px] text-[var(--sec)]">Cambiar sucursal</span>
                  </span>
                ) : null}
              </Link>
            </TooltipLateral>
          </div>
        ) : null}

        {/* Pie de sesión */}
        <div
          className={[
            'flex shrink-0 border-t border-[var(--lin)]',
            expandido
              ? 'items-center justify-between gap-2 px-3 py-2.5'
              : 'flex-col items-center gap-2 py-2.5',
          ].join(' ')}
        >
          <TooltipLateral texto={usuario.usuario.nombre} activo={!expandido}>
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--txt)] text-sm font-bold text-[var(--bg)]"
                aria-hidden
              >
                {iniciales}
              </div>
              {expandido ? (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--txt)]">{usuario.usuario.nombre}</p>
                  <p className="truncate text-[11px] text-[var(--sec)]">{usuario.rol?.nombre ?? 'Usuario'}</p>
                </div>
              ) : null}
            </div>
          </TooltipLateral>

          <TooltipLateral texto="Salir" activo={!expandido}>
            <button
              type="button"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--radio-chico)] text-[var(--sec)] hover:bg-[var(--ele)] hover:text-[var(--txt)]"
              aria-label="Salir"
              onClick={() => void cerrarSesion()}
            >
              <Icono nombre="salir" tamano={20} />
            </button>
          </TooltipLateral>
        </div>
      </nav>
    </Tooltip.Provider>
  );
}
