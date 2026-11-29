'use client';

import { useCallback, useState, type ClipboardEvent } from 'react';
import { filtrarCampo } from '@taco/shared';
import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';
import {
  limpiarMontoPegado,
  mostrarMontoCampo,
  parsearMontoCampo,
  textoEdicionMonto,
} from '@/utils/monto-campo';

type PropsCampoMonto = {
  etiqueta: string;
  valor: number | null;
  onCambio: (v: number | null) => void;
  mensajeError?: string;
  id?: string;
  disabled?: boolean;
};

export function CampoMonto({ etiqueta, valor, onCambio, mensajeError, id, disabled }: PropsCampoMonto) {
  // Mientras se edita manda el texto tecleado; el formato con miles se aplica al salir del campo.
  const [borrador, setBorrador] = useState<string | null>(null);

  let texto: string;
  if (borrador === null) texto = mostrarMontoCampo(valor);
  // Si `valor` cambió desde fuera mientras se editaba, se muestra el valor nuevo.
  else texto = parsearMontoCampo(borrador) === valor ? borrador : textoEdicionMonto(valor);

  const alEditar = useCallback(
    (siguiente: string) => {
      const conComa = siguiente.replace('.', ',');
      setBorrador(conComa);
      onCambio(parsearMontoCampo(conComa));
    },
    [onCambio],
  );
  const campo = useCampo('monto', texto, alEditar);

  const manejarPegado = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const { selectionStart, selectionEnd } = e.currentTarget;
    const pegado = limpiarMontoPegado(e.clipboardData.getData('text'));
    const mezcla =
      texto.slice(0, selectionStart ?? texto.length) + pegado + texto.slice(selectionEnd ?? texto.length);
    alEditar(filtrarCampo('monto', mezcla));
  };

  return (
    <Campo
      etiqueta={etiqueta}
      id={id}
      mensajeError={mensajeError}
      value={texto}
      disabled={disabled}
      inputMode="decimal"
      maxLength={campo.maxLength}
      onFocus={() => setBorrador(textoEdicionMonto(valor))}
      onBlur={() => setBorrador(null)}
      onChange={campo.manejarCambio}
      onPaste={manejarPegado}
    />
  );
}
