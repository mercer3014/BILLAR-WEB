import type { EstadoBarraItem } from '@taco/shared';

const ETIQUETAS: Record<EstadoBarraItem, string> = {
  PENDIENTE: 'En barra',
  LISTO: 'Listo',
  ENTREGADO: 'Entregado',
};

type Props = { estado: EstadoBarraItem };

/** Insignia de comanda en líneas de cuenta. */
export function ChipEstadoBarra({ estado }: Props) {
  return (
    <span className="shrink-0 border border-[var(--linf)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--sec)]">
      {ETIQUETAS[estado]}
    </span>
  );
}