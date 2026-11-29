'use client';

import { createPortal } from 'react-dom';
import type { ReporteCaja } from '@taco/shared';
import { TicketCaja } from '@/components/caja/ticket-caja';
import { Boton } from '@/components/ui/boton';
import { Dialogo } from '@/components/ui/dialogo';

/** Vista previa del reporte X o Z y su impresión en papel de 80 mm. */
export function DialogoReporte({ reporte, onCerrar }: { reporte: ReporteCaja; onCerrar: () => void }) {
  const esZ = reporte.tipo === 'Z';

  return (
    <>
      <Dialogo
        abierto
        titulo={esZ ? 'Caja cerrada · Reporte Z' : 'Reporte X'}
        mensaje={
          esZ
            ? 'Imprime el reporte ahora: al cerrar esta ventana no se vuelve a mostrar.'
            : 'Corte parcial: la caja sigue abierta.'
        }
        onCerrar={onCerrar}
        acciones={
          <>
            <Boton variante="fantasma" onClick={onCerrar}>
              Cerrar
            </Boton>
            <Boton variante="primario" onClick={() => window.print()}>
              Imprimir
            </Boton>
          </>
        }
      >
        <div className="flex justify-center">
          <TicketCaja reporte={reporte} />
        </div>
      </Dialogo>

      {/* Copia fuera de la aplicación: al imprimir solo sale esto (ver globals.css) */}
      {createPortal(
        <div className="impresion-ticket">
          <style>{'@page { margin: 0; }'}</style>
          <TicketCaja reporte={reporte} />
        </div>,
        document.body,
      )}
    </>
  );
}
