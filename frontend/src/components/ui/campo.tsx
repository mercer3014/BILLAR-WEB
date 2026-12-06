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
  'min-h-[40px] [@media(pointer:coarse)]:min-h-[44px] w-full rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]';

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
    <div className={['flex flex-col', esCompacto ? 'gap-0.5' : 'gap-1.5'].join(' ')}>
      <label
        htmlFor={idCampo}
        className={[
          etiquetaOculta ? 'sr-only' : 'etiqueta texto-secundario',
          esCompacto ? 'text-xs leading-tight' : '',
        ].join(' ')}
      >
        {etiqueta}
      </label>
      <div
        className={[
          'flex items-center gap-2 rounded-sm border bg-[var(--bg)] focus-within:border-[var(--pano)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--pano)]',
          esCompacto
            ? 'min-h-[40px] px-2.5 [@media(pointer:coarse)]:min-h-[44px]'
            : 'min-h-[44px] px-3',
          tieneError ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
          className,
        ].join(' ')}
      >
        {adorno}
        <input
          id={idCampo}
          className={[
            'w-full min-w-0 flex-1 border-0 bg-transparent text-[var(--txt)] outline-none',
            esCompacto
              ? 'min-h-[38px] text-sm [@media(pointer:coarse)]:min-h-[42px]'
              : 'min-h-[44px]',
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
          className={[esCompacto ? 'text-xs leading-tight' : 'text-sm', 'text-[var(--ocupada)]'].join(' ')}
          role="alert"
        >
          {mensajeError}
        </p>
      ) : null}
    </div>
  );
}
