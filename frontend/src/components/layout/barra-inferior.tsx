'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Icono } from '@/components/ui/icono';
import { useSesion } from '@/components/providers/contexto-sesion';
import { enlacesVisiblesPara, esRutaActiva, gruposVisiblesPara } from '@/constants/enlaces-nav';
import { useResumenBarras } from '@/hooks/use-resumen-barras';

const UMBRAL_CIERRE_PX = 80;

/** Navegación inferior en teléfonos y tablets (< 1024 px): 4 accesos + hoja "Más". */
export function BarraInferior() {
  const ruta = usePathname();
  const { usuario } = useSesion();
  const mesasEnUso = useResumenBarras()?.metricas.mesasEnUso ?? 0;

  const [abierto, setAbierto] = useState(false);
  const [desplazamientoY, setDesplazamientoY] = useState(0);
  const inicioArrastreY = useRef<number | null>(null);

  const enlaces = useMemo(() => enlacesVisiblesPara(usuario), [usuario]);
  const grupos = useMemo(() => gruposVisiblesPara(usuario), [usuario]);

  const accesosDirectos = useMemo(() => enlaces.slice(0, 4), [enlaces]);
  const activoEnDirectos = accesosDirectos.some((e) => esRutaActiva(ruta, e.href));
  const activoEnMas = !activoEnDirectos && enlaces.some((e) => esRutaActiva(ruta, e.href));

  const alIniciarGesto = (e: PointerEvent<HTMLDivElement>) => {
    // No interceptar botones ni enlaces dentro del encabezado de la hoja
    if (e.target instanceof Element && e.target.closest('button, a')) return;
    inicioArrastreY.current = e.clientY;
    setDesplazamientoY(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const alMoverGesto = (e: PointerEvent<HTMLDivElement>) => {
    if (inicioArrastreY.current === null) return;
    const delta = Math.max(0, e.clientY - inicioArrastreY.current);
    setDesplazamientoY(delta);
  };

  const alTerminarGesto = (e: PointerEvent<HTMLDivElement>) => {
    if (inicioArrastreY.current === null) return;
    const delta = Math.max(0, e.clientY - inicioArrastreY.current);
    inicioArrastreY.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDesplazamientoY(0);
    if (delta >= UMBRAL_CIERRE_PX) {
      setAbierto(false);
    }
  };

  const manejarCambioAbierto = (siguiente: boolean) => {
    setAbierto(siguiente);
    if (!siguiente) {
      inicioArrastreY.current = null;
      setDesplazamientoY(0);
    }
  };

  return (
    <>
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[var(--lin)] bg-[var(--sup)] lg:hidden"
        aria-label="Navegación principal"
      >
        {accesosDirectos.map((enlace) => {
          const activo = esRutaActiva(ruta, enlace.href);
          return (
            <Link
              key={enlace.href}
              href={enlace.href}
              className={[
                'relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs',
                activo ? 'font-semibold text-[var(--txt)]' : 'text-[var(--sec)]',
              ].join(' ')}
              aria-current={activo ? 'page' : undefined}
            >
              <Icono nombre={enlace.icono} tamano={22} accentuar={activo} />
              <span className="max-w-full truncate">{enlace.etiqueta}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Más secciones"
          aria-haspopup="dialog"
          aria-expanded={abierto}
          className={[
            'relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs',
            abierto || activoEnMas ? 'font-semibold text-[var(--txt)]' : 'text-[var(--sec)]',
          ].join(' ')}
        >
          <Icono nombre="menu-mas" tamano={22} accentuar={abierto || activoEnMas} />
          <span>Más</span>
        </button>
      </nav>

      <Dialog.Root open={abierto} onOpenChange={manejarCambioAbierto}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[rgba(0,0,0,0.72)] lg:hidden" />
          <Dialog.Content
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[82dvh] flex-col border-t border-[var(--linf)] bg-[var(--sup)] text-[var(--txt)] shadow-[0_-6px_0_rgba(0,0,0,0.35)] outline-none lg:hidden"
            style={
              desplazamientoY > 0
                ? { transform: `translateY(${desplazamientoY}px)` }
                : undefined
            }
          >
            {/* Zona de gesto para arrastrar hacia abajo */}
            <div
              className="flex shrink-0 touch-none flex-col border-b border-[var(--lin)]"
              onPointerDown={alIniciarGesto}
              onPointerMove={alMoverGesto}
              onPointerUp={alTerminarGesto}
              onPointerCancel={alTerminarGesto}
            >
              <div className="flex justify-center pt-2.5 pb-1" aria-hidden>
                <span className="h-1 w-10 bg-[var(--linf)]" />
              </div>
              <div className="flex items-center justify-between gap-2 px-4 pb-2.5">
                <div>
                  <Dialog.Title className="titulo-md leading-tight">Secciones</Dialog.Title>
                  <Dialog.Description className="sr-only">
                    Lista completa de módulos agrupados disponibles según tus permisos.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Cerrar menú"
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radio-chico)] text-[var(--sec)] hover:bg-[var(--ele)] hover:text-[var(--txt)]"
                  >
                    <Icono nombre="cerrar" tamano={20} />
                  </button>
                </Dialog.Close>
              </div>
            </div>

            {/* Lista agrupada con scroll interno */}
            <nav
              aria-label="Todas las secciones"
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <div className="flex flex-col gap-3">
                {grupos.map((grupo) => (
                  <section key={grupo.id} aria-labelledby={`hoja-grupo-${grupo.id}`}>
                    <h2
                      id={`hoja-grupo-${grupo.id}`}
                      className="etiqueta px-2 pb-1.5 text-[11px] text-[var(--sec)]"
                    >
                      {grupo.etiqueta}
                    </h2>
                    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {grupo.enlaces.map((enlace) => {
                        const activo = esRutaActiva(ruta, enlace.href);
                        const esSalonConMesas = enlace.href === '/salon' && mesasEnUso > 0;
                        return (
                          <li key={enlace.href}>
                            <Link
                              href={enlace.href}
                              onClick={() => setAbierto(false)}
                              aria-current={activo ? 'page' : undefined}
                              className={[
                                'relative flex min-h-[48px] items-center gap-3 border px-3 py-2 text-sm',
                                activo
                                  ? 'border-[var(--linf)] bg-[var(--ele)] font-semibold text-[var(--txt)] before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-[var(--neon)] before:content-[""]'
                                  : 'border-transparent text-[var(--txt)] hover:bg-[var(--ele)]/60',
                              ].join(' ')}
                            >
                              <Icono nombre={enlace.icono} tamano={20} accentuar={activo} />
                              <span className="min-w-0 flex-1 truncate">{enlace.etiqueta}</span>
                              {esSalonConMesas ? (
                                <span className="min-w-5 bg-[var(--ocupada)] px-1 text-center text-[11px] font-bold leading-5 text-[var(--bg)]">
                                  {mesasEnUso}
                                  <span className="sr-only"> mesas en uso</span>
                                </span>
                              ) : null}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </nav>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
