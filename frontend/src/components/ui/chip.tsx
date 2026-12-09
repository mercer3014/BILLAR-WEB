import type { ReactNode } from 'react';
import { Icono, type NombreIcono } from '@/components/ui/icono';

export type EstadoMesa = 'libre' | 'ocupada' | 'excedida' | 'pausada' | 'reservada' | 'inactiva' | 'mantenimiento';

const colores: Record<EstadoMesa, string> = {
  libre: 'var(--libre)',
  ocupada: 'var(--ocupada)',
  excedida: 'var(--excedida)',
  pausada: 'var(--pausada)',
  reservada: 'var(--reservada)',
  inactiva: 'var(--sec)',
  mantenimiento: 'var(--sec)',
};

const etiquetas: Record<EstadoMesa, string> = {
  libre: 'LIBRE',
  ocupada: 'OCUPADA',
  excedida: '+MIN',
  pausada: 'PAUSADA',
  reservada: 'RESERVADA',
  inactiva: 'INACTIVA',
  mantenimiento: 'MANTENIMIENTO',
};

type PropsChip = {
  estado: EstadoMesa;
  texto?: string;
  icono?: NombreIcono;
  className?: string;
  children?: ReactNode;
};

export function Chip({ estado, texto, icono, className = '', children }: PropsChip) {
  const color = colores[estado];
  const etiqueta = texto ?? etiquetas[estado];

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-xs border-[1.5px] px-1.5 py-0.5',
        'text-xs font-bold tracking-[0.08em] whitespace-nowrap',
        className,
      ].join(' ')}
      style={{ borderColor: color, color }}
    >
      {icono ? (
        <span style={{ color }}>
          <Icono nombre={icono} tamano={14} aria-hidden />
        </span>
      ) : null}
      {children ?? etiqueta}
    </span>
  );
}