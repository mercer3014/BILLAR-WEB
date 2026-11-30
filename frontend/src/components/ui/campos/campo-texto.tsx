'use client';

import { Campo } from '@/components/ui/campo';
import { Icono } from '@/components/ui/icono';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoTexto = {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  variante?: 'nombreCosa' | 'textoLibre';
  mensajeError?: string;
  id?: string;
  autoComplete?: string;
  disabled?: boolean;
  /** Límite real mostrado en HTML (p. ej. si el `onCambio` recorta aparte). */
  maxLength?: number;
  /** Barra de filtros: sin etiqueta visible, con lupa y texto de ayuda dentro del campo. */
  buscador?: boolean;
  placeholder?: string;
};

export function CampoTexto({
  etiqueta,
  valor,
  onCambio,
  variante = 'nombreCosa',
  mensajeError,
  id,
  autoComplete,
  disabled,
  maxLength: maxLengthProp,
  buscador,
  placeholder,
}: PropsCampoTexto) {
  const campo = useCampo(variante, valor, onCambio);
  const maxLength =
    maxLengthProp !== undefined ? Math.min(maxLengthProp, campo.maxLength) : campo.maxLength;

  return (
    <Campo
      etiqueta={etiqueta}
      etiquetaOculta={buscador}
      compacto={buscador || undefined}
      adorno={buscador ? <Icono nombre="buscar" tamano={18} className="shrink-0 text-[var(--sec)]" /> : undefined}
      placeholder={placeholder ?? (buscador ? `${etiqueta}…` : undefined)}
      type={buscador ? 'search' : undefined}
      id={id}
      mensajeError={mensajeError}
      value={valor}
      disabled={disabled}
      autoComplete={autoComplete}
      inputMode={campo.inputMode}
      maxLength={maxLength}
      onChange={campo.manejarCambio}
      onPaste={campo.manejarPegado}
    />
  );
}