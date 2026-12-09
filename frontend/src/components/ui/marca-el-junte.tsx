'use client';

import { useMarcaVisible } from '@/hooks/use-marca-negocio';

type TamanoMarca = 'sm' | 'md' | 'lg';

const tamanos: Record<TamanoMarca, number> = { sm: 32, md: 36, lg: 72 };

/**
 * Logo del negocio: el que subió el dueño en el lobby («Logo y nombre del negocio»)
 * o, si no hay, el de fábrica. `sinSesion` (pantalla de ingreso) usa el recordado en el equipo.
 */
export function MarcaElJunte({
  tamano = 'md',
  className = '',
  sinSesion = false,
}: {
  tamano?: TamanoMarca;
  className?: string;
  sinSesion?: boolean;
}) {
  const { nombre, logo, propio } = useMarcaVisible(!sinSesion);
  const lado = tamanos[tamano];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- el logo puede venir del API o ser un data URL
    <img
      src={logo}
      alt={nombre}
      width={lado}
      height={lado}
      decoding="async"
      className={[
        'shrink-0 object-contain',
        // El de fábrica es redondo; uno propio se muestra entero, sin recortarlo
        propio ? 'rounded-sm' : 'rounded-full',
        className,
      ].join(' ')}
      style={{ width: lado, height: lado }}
    />
  );
}

/** Nombre comercial del negocio, para acompañar el logo. */
export function NombreNegocio({ sinSesion = false, className = '' }: { sinSesion?: boolean; className?: string }) {
  const { nombre } = useMarcaVisible(!sinSesion);
  return <span className={className}>{nombre}</span>;
}
