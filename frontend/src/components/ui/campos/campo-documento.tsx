'use client';

import { Campo } from '@/components/ui/campo';
import { useCampo } from '@/hooks/use-campo';

type PropsCampoDocumento = {
  etiqueta?: string;
  documento: string;
  onCambioDocumento: (v: string) => void;
  complemento?: string;
  onCambioComplemento?: (v: string) => void;
  mensajeErrorDocumento?: string;
  mensajeErrorComplemento?: string;
  idDocumento?: string;
  idComplemento?: string;
  disabled?: boolean;
  /** Pasaporte, CEX u OTRO: admite letras */
  alfanumerico?: boolean;
};

export function CampoDocumento({
  etiqueta = 'Documento',
  documento,
  onCambioDocumento,
  complemento = '',
  onCambioComplemento,
  mensajeErrorDocumento,
  mensajeErrorComplemento,
  idDocumento,
  idComplemento,
  disabled,
  alfanumerico = false,
}: PropsCampoDocumento) {
  const tipoDoc = alfanumerico ? 'documentoAlfanumerico' : 'documento';
  const principal = useCampo(tipoDoc, documento, onCambioDocumento);
  const extra = useCampo('complemento', complemento, onCambioComplemento ?? (() => {}));

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <Campo
          etiqueta={etiqueta}
          id={idDocumento}
          mensajeError={mensajeErrorDocumento}
          value={documento}
          disabled={disabled}
          inputMode={alfanumerico ? 'text' : 'numeric'}
          pattern={alfanumerico ? undefined : '[0-9]*'}
          maxLength={principal.maxLength}
          onChange={principal.manejarCambio}
          onPaste={principal.manejarPegado}
        />
      </div>
      {onCambioComplemento ? (
        <div className="w-full sm:w-28">
          <Campo
            etiqueta="Complemento"
            id={idComplemento}
            mensajeError={mensajeErrorComplemento}
            value={complemento}
            disabled={disabled}
            inputMode={extra.inputMode}
            maxLength={extra.maxLength}
            onChange={extra.manejarCambio}
            onPaste={extra.manejarPegado}
          />
        </div>
      ) : null}
    </div>
  );
}