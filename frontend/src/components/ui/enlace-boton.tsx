import Link from 'next/link';
import type { ComponentProps } from 'react';
import { clasesBoton, type VarianteBoton } from '@/components/ui/boton';

type PropsEnlaceBoton = ComponentProps<typeof Link> & {
  variante?: VarianteBoton;
};

/** Enlace con la apariencia de `Boton` (un `<button>` dentro de un `<a>` no es HTML válido). */
export function EnlaceBoton({ variante = 'secundario', className = '', ...rest }: PropsEnlaceBoton) {
  return <Link className={clasesBoton(variante, false, className)} {...rest} />;
}
