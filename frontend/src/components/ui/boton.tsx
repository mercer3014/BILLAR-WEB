import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export type VarianteBoton = 'primario' | 'secundario' | 'fantasma' | 'acento' | 'peligro';

type PropsBoton = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: VarianteBoton;
  children: ReactNode;
  altoExtra?: boolean;
};

const estilos: Record<VarianteBoton, string> = {
  // En botones sólidos el trazo de acento del ícono toma el color del texto (como .btn.prim .ic .a del prototipo)
  primario: 'bg-[var(--accion)] text-[var(--sobre-accion)] font-semibold [&_svg_path]:stroke-current [&_svg_circle]:stroke-current',
  secundario: 'border border-[var(--linf)] text-[var(--txt)] font-semibold bg-transparent',
  fantasma: 'text-[var(--sec)] font-semibold bg-transparent',
  acento: 'bg-[var(--neon)] text-[var(--bg)] font-semibold [&_svg_path]:stroke-current [&_svg_circle]:stroke-current',
  peligro: 'bg-[var(--peligro)] text-white font-semibold [&_svg_path]:stroke-current [&_svg_circle]:stroke-current',
};

/** Apariencia del botón. También la usa `EnlaceBoton`, para navegar con el mismo estilo. */
const interaccion =
  'transition-[color,background-color,border-color,opacity,transform] duration-150 motion-reduce:transition-none active:scale-[0.97] motion-reduce:active:scale-100';

export function clasesBoton(variante: VarianteBoton = 'secundario', altoExtra = false, className = '') {
  const hover: Record<VarianteBoton, string> = {
    primario: 'hover:bg-[var(--accion-hover)]',
    secundario: 'hover:border-[var(--txt)] hover:bg-[var(--ele)]',
    fantasma: 'hover:bg-[var(--ele)] hover:text-[var(--txt)]',
    acento: 'hover:opacity-90',
    peligro: 'hover:opacity-90',
  };
  return [
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radio-chico)] px-5',
    'whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pano)]',
    'disabled:cursor-not-allowed disabled:opacity-50',
    interaccion,
    altoExtra ? 'min-h-[56px] text-base' : 'text-sm',
    estilos[variante],
    hover[variante],
    className,
  ].join(' ');
}

export const Boton = forwardRef<HTMLButtonElement, PropsBoton>(function Boton(
  { variante = 'secundario', altoExtra, className = '', children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={clasesBoton(variante, altoExtra, className)} {...rest}>
      {children}
    </button>
  );
});