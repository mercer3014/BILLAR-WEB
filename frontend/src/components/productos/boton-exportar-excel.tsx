'use client';

import { useState } from 'react';
import { Boton } from '@/components/ui/boton';
import { Icono } from '@/components/ui/icono';
import { avisar } from '@/components/ui/dialogo';

type Props = {
  onExportar: () => Promise<void>;
  etiqueta?: string;
  className?: string;
};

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

  const texto = generando ? 'Generando…' : 'Exportar';

  return (
    <Boton
      variante="secundario"
      className={['!px-3', className].filter(Boolean).join(' ')}
      disabled={generando}
      onClick={() => void ejecutar()}
      aria-label={etiqueta}
      title={etiqueta}
    >
      <span className="inline-flex min-h-[var(--control-h)] items-center gap-1.5">
        <Icono nombre="excel" tamano={20} aria-hidden />
        <span className="hidden sm:inline">{texto}</span>
      </span>
    </Boton>
  );
}