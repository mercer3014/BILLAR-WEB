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
};

/** Una fila por billete y moneda: cantidad y subtotal. */
export function ContadorDenominaciones({ denominaciones, cantidades, onCambio, disabled }: Props) {
  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-x-6 gap-y-5 sm:grid-cols-2">
      {GRUPOS.map((grupo) => (
        <fieldset key={grupo.tipo} className="flex min-w-0 flex-col gap-2">
          <legend className="titulo-md mb-2">{grupo.titulo}</legend>
          {denominaciones
            .filter((d) => d.tipo === grupo.tipo)
            .map((d) => (
              <div key={d.id} className="flex items-end gap-3">
                <div className="min-w-0 flex-1">
                  <CampoEntero
                    etiqueta={d.etiqueta}
                    valor={cantidades[d.id] ?? ''}
                    onCambio={(v) => onCambio(d.id, v.slice(0, MAX_DIGITOS))}
                    maxLength={MAX_DIGITOS}
                    disabled={disabled}
                  />
                </div>
                <output
                  className="cifras-md flex min-h-[44px] w-28 shrink-0 items-center justify-end text-right"
                  aria-label={`Subtotal de ${d.etiqueta}`}
                  aria-live="off"
                >
                  {formatoBs(subtotalDenominacion(d.valor, Number(cantidades[d.id] || 0)))}
                </output>
              </div>
            ))}
        </fieldset>
      ))}
    </div>
  );
}
