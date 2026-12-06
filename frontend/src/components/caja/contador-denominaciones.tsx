'use client';

import { MAX_CANTIDAD_DENOMINACION, subtotalDenominacion, type DenominacionCaja } from '@taco/shared';
import { CampoEntero } from '@/components/ui/campos';
import type { CantidadesConteo } from '@/utils/caja-vista';
import { formatoBs } from '@/utils/formato';

const GRUPOS = [
  { tipo: 'BILLETE', titulo: 'Billetes' },
  { tipo: 'MONEDA', titulo: 'Monedas' },
] as const;

const MAX_DIGITOS = String(MAX_CANTIDAD_DENOMINACION).length;

type Props = {
  denominaciones: DenominacionCaja[];
  cantidades: CantidadesConteo;
  onCambio: (denominacionId: string, cantidad: string) => void;
  disabled?: boolean;
  /** En diálogos usa 2 columnas; en pantalla completa hasta 3 columnas. */
  compacto?: boolean;
};

/** Grilla densa por billete y moneda: cantidad corta y subtotal alineado. */
export function ContadorDenominaciones({ denominaciones, cantidades, onCambio, disabled, compacto = false }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      {GRUPOS.map((grupo) => {
        const items = denominaciones.filter((d) => d.tipo === grupo.tipo);
        if (items.length === 0) return null;
        return (
          <fieldset key={grupo.tipo} className="flex min-w-0 flex-col gap-1.5">
            <legend className="etiqueta texto-secundario mb-0.5 text-xs">{grupo.titulo}</legend>
            <div
              className={[
                'grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3',
                compacto ? 'lg:grid-cols-4' : 'lg:grid-cols-4 xl:grid-cols-5',
              ].join(' ')}
            >
              {items.map((d) => {
                const valorTexto = cantidades[d.id] ?? '';
                const cantidadNum = Number(valorTexto || 0);
                const subtotal = subtotalDenominacion(d.valor, cantidadNum);
                const tieneValor = cantidadNum > 0;
                return (
                  <div
                    key={d.id}
                    className={[
                      'flex items-end justify-between gap-2 rounded-sm border bg-[var(--bg)] px-2 py-1.5',
                      tieneValor ? 'border-[var(--linf)]' : 'border-[var(--lin)]',
                    ].join(' ')}
                  >
                    <div className="w-20 shrink-0">
                      <CampoEntero
                        etiqueta={d.etiqueta}
                        valor={valorTexto}
                        onCambio={(v) => onCambio(d.id, v.slice(0, MAX_DIGITOS))}
                        maxLength={MAX_DIGITOS}
                        disabled={disabled}
                      />
                    </div>
                    <output
                      className={[
                        'cifras-sm flex min-h-[40px] min-w-0 flex-1 items-center justify-end text-right tabular-nums [@media(pointer:coarse)]:min-h-[44px]',
                        tieneValor ? 'font-semibold text-[var(--txt)]' : 'text-[var(--sec)]',
                      ].join(' ')}
                      aria-label={`Subtotal de ${d.etiqueta}`}
                      aria-live="off"
                    >
                      {formatoBs(subtotal)}
                    </output>
                  </div>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
