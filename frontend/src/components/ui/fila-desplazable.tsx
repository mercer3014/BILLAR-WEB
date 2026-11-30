'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

const TOLERANCIA_BORDE_PX = 2;
const SELECTOR_ACTIVO =
  '[aria-selected="true"], [aria-pressed="true"], [aria-current="page"], [aria-current="true"]';

type PropsFilaDesplazable = {
  children: ReactNode;
  /** Etiqueta accesible para la región desplazable (`aria-label`). */
  etiqueta: string;
  className?: string;
  /** Fondo sobre el que vive la fila para fundir las sombras de borde en claro y oscuro. */
  fondo?: 'fondo' | 'superficie';
};

/**
 * Envuelve pestañas, filtros o chips en una sola fila desplazable horizontalmente.
 * En pantallas donde todo cabe se ve igual que una fila normal, sin sombras ni barra.
 * No añade `role="tablist"` ni altera los botones hijos para no interferir con teclado.
 */
export function FilaDesplazable({
  children,
  etiqueta,
  className,
  fondo = 'fondo',
}: PropsFilaDesplazable) {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const pistaRef = useRef<HTMLDivElement>(null);
  const ultimoActivoRef = useRef<HTMLElement | null>(null);
  const [bordes, setBordes] = useState({ izquierda: false, derecha: false });

  const actualizarBordes = useCallback(() => {
    const el = contenedorRef.current;
    if (!el) return;
    const izquierda = el.scrollLeft > TOLERANCIA_BORDE_PX;
    const derecha = el.scrollLeft + el.clientWidth < el.scrollWidth - TOLERANCIA_BORDE_PX;
    setBordes((prev) =>
      prev.izquierda === izquierda && prev.derecha === derecha ? prev : { izquierda, derecha },
    );
  }, []);

  useEffect(() => {
    const contenedor = contenedorRef.current;
    const pista = pistaRef.current;
    if (!contenedor || !pista) return;

    const enfocarActivoSiFuera = (elemento: HTMLElement, comportamiento: ScrollBehavior) => {
      if (contenedor.scrollWidth <= contenedor.clientWidth + TOLERANCIA_BORDE_PX) return;
      const rectContenedor = contenedor.getBoundingClientRect();
      const rectElemento = elemento.getBoundingClientRect();
      const fueraIzq = rectElemento.left < rectContenedor.left + TOLERANCIA_BORDE_PX;
      const fueraDer = rectElemento.right > rectContenedor.right - TOLERANCIA_BORDE_PX;
      if (fueraIzq || fueraDer) {
        elemento.scrollIntoView({
          behavior: comportamiento,
          inline: 'nearest',
          block: 'nearest',
        });
      }
    };

    const activoInicial = contenedor.querySelector<HTMLElement>(SELECTOR_ACTIVO);
    ultimoActivoRef.current = activoInicial;
    if (activoInicial) {
      enfocarActivoSiFuera(activoInicial, 'auto');
    }

    const frameInicial = window.requestAnimationFrame(actualizarBordes);

    const onScroll = () => actualizarBordes();
    contenedor.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', actualizarBordes, { passive: true });

    const observadorTamano = new ResizeObserver(() => {
      actualizarBordes();
    });
    observadorTamano.observe(contenedor);
    observadorTamano.observe(pista);

    // Al cambiar el botón/pestaña activo, lo desplaza a la vista respetando prefers-reduced-motion
    const observadorActivo = new MutationObserver(() => {
      actualizarBordes();
      const nuevoActivo = contenedor.querySelector<HTMLElement>(SELECTOR_ACTIVO);
      if (nuevoActivo && nuevoActivo !== ultimoActivoRef.current) {
        ultimoActivoRef.current = nuevoActivo;
        if (contenedor.scrollWidth > contenedor.clientWidth + TOLERANCIA_BORDE_PX) {
          const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          nuevoActivo.scrollIntoView({
            behavior: reducir ? 'auto' : 'smooth',
            inline: 'nearest',
            block: 'nearest',
          });
        }
      }
    });
    observadorActivo.observe(pista, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'aria-pressed', 'aria-current'],
    });

    return () => {
      window.cancelAnimationFrame(frameInicial);
      contenedor.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', actualizarBordes);
      observadorTamano.disconnect();
      observadorActivo.disconnect();
    };
  }, [actualizarBordes]);

  const colorBorde = fondo === 'superficie' ? 'var(--sup)' : 'var(--bg)';

  return (
    <div
      className={['relative min-w-0 max-w-full', className].filter(Boolean).join(' ')}
      role="region"
      aria-label={etiqueta}
    >
      <span
        aria-hidden="true"
        className={[
          'pointer-events-none absolute inset-y-0 left-0 z-10 w-7 transition-opacity duration-150',
          bordes.izquierda ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
        style={{ background: `linear-gradient(to right, ${colorBorde} 20%, transparent)` }}
      />
      <div
        ref={contenedorRef}
        className="sin-barra-scroll -my-0.5 min-w-0 max-w-full snap-x snap-proximity overflow-x-auto overscroll-x-contain py-0.5"
      >
        <div ref={pistaRef} className="fila-desplazable-pista flex w-max min-w-full flex-nowrap">
          {children}
        </div>
      </div>
      <span
        aria-hidden="true"
        className={[
          'pointer-events-none absolute inset-y-0 right-0 z-10 w-7 transition-opacity duration-150',
          bordes.derecha ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
        style={{ background: `linear-gradient(to left, ${colorBorde} 20%, transparent)` }}
      />
    </div>
  );
}
