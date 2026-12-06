'use client';

import type { MetodoPagoDisponible } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import type { FilaPago, PagoEditado } from '@/utils/pagos-cobro';

type TipoMetodo = 'efectivo' | 'qr' | 'tarjeta' | 'transferencia' | 'otro';

function tipoMetodo(m: MetodoPagoDisponible): TipoMetodo {
  if (m.afectaEfectivo) return 'efectivo';
  const texto = `${m.codigo} ${m.nombre}`.toLowerCase();
  if (texto.includes('qr')) return 'qr';
  if (texto.includes('tarj') || texto.includes('card') || texto.includes('pos')) return 'tarjeta';
  if (texto.includes('transf') || texto.includes('banc') || texto.includes('depos')) return 'transferencia';
  return 'otro';
}

/** Dibujo de cada forma de pago, con el mismo trazo que el resto de íconos. */
export function IconoMetodo({ metodo, tamano = 22 }: { metodo: MetodoPagoDisponible; tamano?: number }) {
  const trazo = {
    width: tamano,
    height: tamano,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'square' as const,
    strokeLinejoin: 'miter' as const,
    'aria-hidden': true,
  };
  switch (tipoMetodo(metodo)) {
    case 'efectivo':
      return (
        <svg {...trazo}>
          <path d="M2 6h20v12H2z" />
          <circle cx="12" cy="12" r="3" />
          <path d="M5 9v6M19 9v6" />
        </svg>
      );
    case 'qr':
      return (
        <svg {...trazo}>
          <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z" />
          <path d="M6 6h1v1H6zM17 6h1v1h-1zM6 17h1v1H6z" />
          <path d="M14 14h3v3h-3zM20 14v1M14 20h1M18 18h3v3h-3" />
        </svg>
      );
    case 'tarjeta':
      return (
        <svg {...trazo}>
          <path d="M2 5h20v14H2z" />
          <path d="M2 10h20M6 15h4" />
        </svg>
      );
    case 'transferencia':
      return (
        <svg {...trazo}>
          <path d="M4 8h15l-4-4M20 16H5l4 4" />
        </svg>
      );
    default:
      return (
        <svg {...trazo}>
          <path d="M3 7h18v12H3z" />
          <path d="M3 7l3-4h12l3 4M12 11v4" />
        </svg>
      );
  }
}

type PropsBotonesMetodo = {
  metodos: MetodoPagoDisponible[];
  elegidoId: string | null | undefined;
  /** Métodos que no se pueden elegir ahora (p. ej. efectivo ya usado en otro pago) */
  bloqueado?: (m: MetodoPagoDisponible) => boolean;
  disabled: boolean;
  /** Botones altos con el ícono arriba (cobro simple) o bajos con el ícono al lado (varios métodos) */
  grandes?: boolean;
  onElegir: (m: MetodoPagoDisponible) => void;
};

/** Botones para elegir la forma de pago: uno por método que devuelve la API. */
export function BotonesMetodo({ metodos, elegidoId, bloqueado, disabled, grandes = false, onElegir }: PropsBotonesMetodo) {
  return (
    <div className={grandes ? 'grid grid-cols-2 gap-2 sm:grid-cols-3' : 'grid grid-cols-2 gap-2'}>
      {metodos.map((m) => {
        const activo = m.id === elegidoId;
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={activo}
            disabled={disabled || (bloqueado?.(m) ?? false)}
            onClick={() => onElegir(m)}
            className={[
              'flex items-center justify-center rounded-sm border text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none',
              'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pano)]',
              'disabled:cursor-not-allowed disabled:opacity-50',
              grandes ? 'min-h-[64px] flex-col gap-1 px-2 py-2' : 'min-h-[var(--control-h)] gap-2 px-2',
              activo
                ? 'border-[var(--txt)] bg-[var(--txt)] text-[var(--bg)] disabled:opacity-100'
                : 'border-[var(--linf)] text-[var(--txt)] hover:bg-[var(--ele)]',
            ].join(' ')}
          >
            <IconoMetodo metodo={m} tamano={grandes ? 24 : 18} />
            <span className="leading-tight">{m.nombre}</span>
          </button>
        );
      })}
    </div>
  );
}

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

/** Método, monto y referencia de uno de los pagos de la cuenta (pago con varios métodos o fiado). */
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
    <fieldset className="relative flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] p-3">
      <legend className="sr-only">{titulo}</legend>
      <div className="flex min-h-[28px] items-center justify-between gap-2" aria-hidden>
        <span className="etiqueta texto-secundario">{titulo}</span>
      </div>
      {onQuitar ? (
        <button
          type="button"
          className="absolute right-2 top-2 min-h-[28px] rounded-sm px-2 text-xs font-semibold text-[var(--sec)] underline-offset-2 hover:text-[var(--txt)] hover:underline disabled:opacity-50 [@media(pointer:coarse)]:min-h-[var(--control-h)]"
          onClick={onQuitar}
          disabled={disabled}
        >
          Quitar este pago
        </button>
      ) : null}
      <BotonesMetodo
        metodos={metodos}
        elegidoId={metodo?.id}
        bloqueado={(m) => m.afectaEfectivo && efectivoOcupado}
        disabled={disabled}
        onElegir={(m) => onCambio({ metodoId: m.id, referencia: '' })}
      />

      {implicito ? null : (
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <CampoMonto
              etiqueta={efectivo ? 'Recibe en efectivo' : `Monto con ${metodo?.nombre ?? 'este método'}`}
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
    </fieldset>
  );
}
