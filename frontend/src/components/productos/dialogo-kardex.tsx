'use client';

import { useQuery } from '@tanstack/react-query';
import type { FichaProducto } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { Dialogo } from '@/components/ui/dialogo';
import { CLAVE_INVENTARIO } from '@/hooks/use-inventario';
import { obtenerKardex } from '@/services/inventario.service';
import { formatoBs } from '@/utils/formato';
import { ETIQUETA_MOVIMIENTO, formatoStock, mensajeDe } from './apoyo';

type Props = {
  producto: FichaProducto;
  onCerrar: () => void;
};

export function DialogoKardex({ producto, onCerrar }: Props) {
  const consulta = useQuery({
    queryKey: [...CLAVE_INVENTARIO, 'kardex', producto.id],
    queryFn: () => obtenerKardex(producto.id),
  });

  return (
    <Dialogo
      abierto
      amplio
      titulo={`Kardex · ${producto.nombre}`}
      mensaje="Cada línea es una entrada o una salida. El saldo es el que quedó después."
      onCerrar={onCerrar}
      acciones={
        <Boton variante="primario" onClick={onCerrar}>
          Cerrar
        </Boton>
      }
    >
      {consulta.isPending ? <p className="text-sm text-[var(--sec)]">Cargando movimientos…</p> : null}
      {consulta.error ? <p className="text-sm text-[var(--ocupada)]">{mensajeDe(consulta.error)}</p> : null}
      {consulta.data && consulta.data.length === 0 ? (
        <p className="text-sm text-[var(--sec)]">Este producto todavía no tiene movimientos.</p>
      ) : null}
      {consulta.data && consulta.data.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
            <thead>
              <tr className="etiqueta texto-secundario">
                <th className="py-2 pr-3 font-bold">Fecha</th>
                <th className="py-2 pr-3 font-bold">Movimiento</th>
                <th className="py-2 pr-3 text-right font-bold">Cantidad</th>
                <th className="py-2 pr-3 text-right font-bold">Costo</th>
                <th className="py-2 text-right font-bold">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {consulta.data.map((linea) => (
                <tr key={linea.id} className="border-t border-[var(--lin)]">
                  <td className="py-2 pr-3 whitespace-nowrap">
                    {new Intl.DateTimeFormat('es-BO', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                      timeZone: 'America/La_Paz',
                    }).format(new Date(linea.fecha))}
                  </td>
                  <td className="py-2 pr-3">
                    {ETIQUETA_MOVIMIENTO[linea.tipo]}
                    {linea.motivo ? <span className="block text-[var(--sec)]">{linea.motivo}</span> : null}
                  </td>
                  <td className="cifras-sm py-2 pr-3 text-right">{formatoStock(linea.cantidad)}</td>
                  <td className="cifras-sm py-2 pr-3 text-right">{formatoBs(linea.costoUnitario)}</td>
                  <td className="cifras-sm py-2 text-right">{formatoStock(linea.saldoResultante)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Dialogo>
  );
}
