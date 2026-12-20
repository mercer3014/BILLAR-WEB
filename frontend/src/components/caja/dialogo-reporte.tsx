'use client';

import { createPortal } from 'react-dom';
import type { ReporteCaja } from '@taco/shared';
import { TicketCaja } from '@/components/caja/ticket-caja';
import { Boton } from '@/components/ui/boton';
import { Dialogo } from '@/components/ui/dialogo';

type Props = {
  reporte: ReporteCaja;
  onCerrar: () => void;
  /** Reporte de un turno ya cerrado abierto desde el historial: se puede volver a ver cuando se quiera */
  desdeHistorial?: boolean;
  /** Quien lo ve tiene acceso al historial de cajas */
  conHistorial?: boolean;
};

/** Vista previa del resumen del turno (X) o del cierre (Z) y su impresión en papel de 80 mm. */
export function DialogoReporte({ reporte, onCerrar, desdeHistorial = false, conHistorial = false }: Props) {
  const esZ = reporte.tipo === 'Z';
  const titulo = desdeHistorial
    ? `Cierre del turno N.º ${reporte.turno.numero}`
    : esZ
      ? 'Caja cerrada'
      : 'Resumen del turno';
  const mensaje = desdeHistorial
    ? 'Copia del cierre guardado. Puedes volver a verla en «Historial de cajas».'
    : esZ
      ? conHistorial
        ? 'Imprime el cierre ahora si lo necesitas en papel. Después lo encuentras en «Historial de cajas».'
        : 'Imprime el cierre ahora: al cerrar esta ventana no se vuelve a mostrar.'
      : 'Cuánto se vendió hasta ahora. La caja sigue abierta.';

  return (
    <>
      <Dialogo
        abierto
        titulo={titulo}
        mensaje={mensaje}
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
