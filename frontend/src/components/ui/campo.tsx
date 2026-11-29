import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

type PropsCampo = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  mensajeError?: string | undefined;
  /** Elemento a la izquierda (ícono) */
  adorno?: ReactNode;
  /** Elemento a la derecha (botón Mostrar, unidad) */
  adornoFinal?: ReactNode;
};

export function Campo({ etiqueta, mensajeError, adorno, adornoFinal, id, className = '', ...inputProps }: PropsCampo) {
  const idAutomatico = useId();
  const idCampo = id ?? idAutomatico;
  const tieneError = Boolean(mensajeError);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idCampo} className="etiqueta texto-secundario">
        {etiqueta}
      </label>
      <div
        className={[
          'flex min-h-[44px] items-center gap-2 border bg-[var(--bg)] px-3 focus-within:border-[var(--pano)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--pano)]',
          tieneError ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
          className,
        ].join(' ')}
      >
        {adorno}
        <input
          id={idCampo}
          className="min-h-[44px] w-full min-w-0 flex-1 border-0 bg-transparent text-[var(--txt)] outline-none"
          aria-invalid={tieneError}
          aria-describedby={tieneError ? `${idCampo}-error` : undefined}
          {...inputProps}
        />
        {adornoFinal}
      </div>
      {tieneError ? (
        <p id={`${idCampo}-error`} className="text-sm text-[var(--ocupada)]" role="alert">
          {mensajeError}
        </p>
      ) : null}
    </div>
  );
}
