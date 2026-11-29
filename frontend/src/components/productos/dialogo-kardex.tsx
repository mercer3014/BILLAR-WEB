'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FichaProducto } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { Dialogo } from '@/components/ui/dialogo';
import { avisar } from '@/components/ui/dialogo';
import { descargarKardexExcel } from '@/services/exportar.service';
import { CLAVE_INVENTARIO } from '@/hooks/use-inventario';
import { obtenerKardex } from '@/services/inventario.service';
import { formatoBs } from '@/utils/formato';
import { formatoFechaHora } from '@/utils/fecha';
import { ETIQUETA_MOVIMIENTO, formatoStock, mensajeDe } from './apoyo';

type Props = {
  producto: FichaProducto;
  onCerrar: () => void;
};

export function DialogoKardex({ producto, onCerrar }: Props) {
  const [exportando, setExportando] = useState(false);
  const consulta = useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'kardex', producto.id],
    queryFn: () => obtenerKardex(producto.id),
  });

  return (
    <Dialogo
      abierto
      extraAncho
      titulo={`Kardex · ${producto.nombre}`}
      mensaje="Cada línea es una entrada o una salida. El saldo es el que quedó después."
      onCerrar={onCerrar}
      acciones={
        <>
          <Boton
            variante="secundario"
            className="!px-3"
            disabled={exportando}
            onClick={() => {
              setExportando(true);
              void descargarKardexExcel({ productoId: producto.id })
                .catch((err) =>
                  avisar({
                    titulo: 'Exportación',
                    mensaje: err instanceof Error ? err.message : 'No se pudo exportar el kardex.',
                  }),
                )
                .finally(() => setExportando(false));
            }}
          >
            {exportando ? 'Generando…' : 'Exportar Excel'}
          </Boton>
          <Boton variante="primario" onClick={onCerrar}>
            Cerrar
          </Boton>
        </>
      }
    >
      {consulta.isPending ? <p className="text-sm text-[var(--sec)]">Cargando movimientos…</p> : null}
      {consulta.error ? <p className="text-sm text-[var(--ocupada)]">{mensajeDe(consulta.error)}</p> : null}
      {consulta.data && consulta.data.length === 0 ? (
        <p className="text-sm text-[var(--sec)]">Este producto todavía no tiene movimientos.</p>
      ) : null}
      {consulta.data && consulta.data.length > 0 ? (
        <div className="max-h-[55dvh] overflow-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="etiqueta texto-secundario">
                <th className="py-1.5 pr-3 font-bold">Fecha</th>
                <th className="py-1.5 pr-3 font-bold">Movimiento</th>
                <th className="py-1.5 pr-3 text-right font-bold">Cantidad</th>
                <th className="py-1.5 pr-3 text-right font-bold">Costo</th>
                <th className="py-1.5 text-right font-bold">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {consulta.data.map((linea) => (
                <tr key={linea.id} className="border-t border-[var(--lin)]">
                  <td className="py-1.5 pr-3 whitespace-nowrap">
                    {formatoFechaHora(linea.fecha)}
                  </td>
                  <td className="py-1.5 pr-3">
                    {ETIQUETA_MOVIMIENTO[linea.tipo]}
                    {linea.motivo ? <span className="ml-1.5 text-xs text-[var(--sec)]">· {linea.motivo}</span> : null}
                  </td>
                  <td className="cifras-sm py-1.5 pr-3 text-right">{formatoStock(linea.cantidad)}</td>
                  <td className="cifras-sm py-1.5 pr-3 text-right">{formatoBs(linea.costoUnitario)}</td>
                  <td className="cifras-sm py-1.5 text-right">{formatoStock(linea.saldoResultante)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Dialogo>
  );
}
