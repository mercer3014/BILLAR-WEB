'use client';

import { createContext, useContext, useId, type InputHTMLAttributes, type ReactNode } from 'react';

/** Contexto para activar densidad compacta en todos los campos descendientes (diálogos y formularios densos). */
const ContextoCampoCompacto = createContext(false);

/** Envuelve un formulario para que todos sus `Campo` (y derivados de `ui/campos/`) usen la variante compacta. */
export function CamposCompactos({ activo = true, children }: { activo?: boolean; children: ReactNode }) {
  return <ContextoCampoCompacto.Provider value={activo}>{children}</ContextoCampoCompacto.Provider>;
}

/** Clase compartida para `<select>` e `<input type="date|time">` en formularios compactos (40 px escritorio, 44 px táctil). */
export const CLASE_CONTROL_COMPACTO =
  'h-[var(--control-h)] w-full rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]';

type PropsCampo = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  mensajeError?: string | undefined;
  /** Elemento a la izquierda (ícono) */
  adorno?: ReactNode;
  /** Elemento a la derecha (botón Mostrar, unidad) */
  adornoFinal?: ReactNode;
  /** Variante densa de 40 px en puntero fino; mantiene 44 px en pantallas táctiles. */
  compacto?: boolean;
  /** Oculta la etiqueta a la vista (los lectores de pantalla la siguen leyendo). Para barras de filtros. */
  etiquetaOculta?: boolean;
};

export function Campo({
  etiqueta,
  mensajeError,
  adorno,
  adornoFinal,
  compacto,
  etiquetaOculta,
  id,
  className = '',
  ...inputProps
}: PropsCampo) {
  const idAutomatico = useId();
  const idCampo = id ?? idAutomatico;
  const tieneError = Boolean(mensajeError);
  const compactoPorContexto = useContext(ContextoCampoCompacto);
  const esCompacto = compacto ?? compactoPorContexto;

  return (
    <div className="flex flex-col gap-1" data-compacto={esCompacto || undefined}>
      <label
        htmlFor={idCampo}
        className={[
          etiquetaOculta ? 'sr-only' : 'etiqueta-campo',
        ].join(' ')}
      >
        {etiqueta}
      </label>
      <div
        className={[
          'flex h-[var(--control-h)] items-center gap-2 rounded-sm border bg-[var(--bg)] px-2.5 transition-colors hover:border-[var(--sec)] focus-within:border-[var(--pano)] focus-within:outline focus-within:outline-1 focus-within:outline-[var(--pano)]',
          tieneError ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
          className,
        ].join(' ')}
      >
        {adorno}
        <input
          id={idCampo}
          className={[
            'h-full w-full min-w-0 flex-1 border-0 bg-transparent text-sm text-[var(--txt)] outline-none',
          ].join(' ')}
          aria-invalid={tieneError}
          aria-describedby={tieneError ? `${idCampo}-error` : undefined}
          {...inputProps}
        />
        {adornoFinal}
      </div>
      {tieneError ? (
        <p
          id={`${idCampo}-error`}
          className="text-xs text-[var(--ocupada)]"
          role="alert"
        >
          {mensajeError}
        </p>
      ) : null}
    </div>
  );
}
