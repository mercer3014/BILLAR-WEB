'use client';

import type { MetodoPagoDisponible } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import type { FilaPago, PagoEditado } from '@/utils/pagos-cobro';

type Props = {
  titulo: string;
  fila: FilaPago;
  metodos: MetodoPagoDisponible[];
  /** Otro renglón ya usa efectivo: solo puede haber uno */
  efectivoOcupado: boolean;
  disabled: boolean;
  onCambio: (cambios: Partial<PagoEditado>) => void;
  onCompletar?: () => void;
  textoCompletar: string;
  onQuitar?: () => void;
};

/** Método, monto y referencia de uno de los pagos de la cuenta. */
export function LineaPago({
  titulo,
  fila,
  metodos,
  efectivoOcupado,
  disabled,
  onCambio,
  onCompletar,
  textoCompletar,
  onQuitar,
}: Props) {
  const { metodo, efectivo, implicito, pago } = fila;

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="etiqueta texto-secundario mb-1.5">{titulo}</legend>
      <div className="grid grid-cols-2 gap-2">
        {metodos.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={m.id === metodo?.id}
            disabled={disabled || (m.afectaEfectivo && efectivoOcupado)}
            onClick={() => onCambio({ metodoId: m.id, referencia: '' })}
            className={[
              'min-h-[var(--control-h)] rounded-sm border border-[var(--linf)] px-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50',
              m.id === metodo?.id ? 'bg-[var(--txt)] text-[var(--bg)] disabled:opacity-100' : 'text-[var(--txt)]',
            ].join(' ')}
          >
            {m.nombre}
          </button>
        ))}
      </div>

      {implicito ? null : (
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <CampoMonto
              etiqueta={efectivo ? 'Monto recibido' : `Monto con ${metodo?.nombre ?? 'este método'}`}
              valor={pago.monto}
              onCambio={(monto) => onCambio({ monto })}
              disabled={disabled}
            />
          </div>
          {onCompletar ? (
            <Boton onClick={onCompletar} disabled={disabled}>
              {textoCompletar}
            </Boton>
          ) : null}
        </div>
      )}

      {metodo?.requiereReferencia ? (
        <CampoTexto
          etiqueta="Referencia del pago"
          valor={pago.referencia}
          onCambio={(v) => onCambio({ referencia: v.slice(0, 80) })}
          maxLength={80}
          autoComplete="off"
          disabled={disabled}
        />
      ) : null}

      {onQuitar ? (
        <Boton variante="fantasma" className="self-end !px-2" onClick={onQuitar} disabled={disabled}>
          Quitar este pago
        </Boton>
      ) : null}
    </fieldset>
  );
}
