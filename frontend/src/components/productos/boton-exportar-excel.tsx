'use client';

import { useState } from 'react';
import { Boton } from '@/components/ui/boton';
import { avisar } from '@/components/ui/dialogo';

type Props = {
  onExportar: () => Promise<void>;
  etiqueta?: string;
  className?: string;
};

function IconoDescarga() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M12 3v12M7 10l5 5 5-5M4 20h16" />
    </svg>
  );
}

export function BotonExportarExcel({ onExportar, etiqueta = 'Exportar a Excel', className }: Props) {
  const [generando, setGenerando] = useState(false);

  const ejecutar = async () => {
    setGenerando(true);
    try {
      await onExportar();
    } catch (err) {
      await avisar({
        titulo: 'Exportación',
        mensaje: err instanceof Error ? err.message : 'No se pudo generar el archivo Excel.',
      });
    } finally {
      setGenerando(false);
    }
  };

  return (
    <Boton
      variante="secundario"
      className={['!px-3', className].filter(Boolean).join(' ')}
      disabled={generando}
      onClick={() => void ejecutar()}
      aria-label={etiqueta}
      title={etiqueta}
    >
      <span className="inline-flex items-center gap-1.5">
        <IconoDescarga />
        <span className="sr-only sm:not-sr-only sm:inline">{generando ? 'Generando…' : etiqueta}</span>
        <span className="sm:sr-only">{generando ? 'Generando…' : 'Excel'}</span>
      </span>
    </Boton>
  );
}