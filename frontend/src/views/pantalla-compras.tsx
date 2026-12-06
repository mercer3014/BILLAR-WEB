'use client';

import { useState } from 'react';
import { tienePermiso, type CompraDetalle } from '@taco/shared';
import { DialogoAnularCompra, DialogoCompra } from '@/components/productos/dialogo-compra';
import { ExportarCompras } from '@/components/productos/exportar-compras';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { useCompras, useFichas, useProveedores } from '@/hooks/use-inventario';
import { formatoBs } from '@/utils/formato';

type DialogoCompras =
  | { tipo: 'compra' }
  | { tipo: 'anular'; compra: CompraDetalle };

export function PantallaCompras() {
  const { usuario } = useSesion();
  const puedeRegistrar = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'compras.registrar');

  const compras = useCompras(puedeRegistrar);
  const proveedores = useProveedores(puedeRegistrar);
  const fichas = useFichas(puedeRegistrar);

  const [dialogo, setDialogo] = useState<DialogoCompras | null>(null);

  if (!puedeRegistrar) {
    return (
      <div className="flex min-w-0 flex-1 flex-col px-3 py-12 text-center sm:px-4">
        <p className="text-[var(--sec)]">No tienes permiso para gestionar compras en esta sucursal.</p>
      </div>
    );
  }

  const filas = compras.data ?? [];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="min-w-0 text-sm text-[var(--sec)]">Registro e historial de compras de mercadería.</p>
        <div className="flex flex-wrap gap-2">
          <ExportarCompras visible={puedeRegistrar} />
          <Boton variante="primario" onClick={() => setDialogo({ tipo: 'compra' })}>
            Nueva compra
          </Boton>
        </div>
      </div>

      {compras.isPending ? (
        <div className="h-40 rounded-md bg-[var(--ele)]" aria-busy="true" aria-label="Cargando compras" />
      ) : compras.error ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center" role="alert">
          <p className="text-[var(--sec)]">{compras.error.message}</p>
          <Boton variante="primario" onClick={() => void compras.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : filas.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--sec)]">Todavía no hay compras registradas.</p>
      ) : (
        <>
        <ul className="flex flex-col gap-2 md:hidden">
          {filas.map((c) => (
            <li key={c.id} className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] p-3">
              <div className="flex min-w-0 items-start justify-between gap-2">
                <p className="min-w-0 break-words font-semibold">N.º {c.numero}</p>
                <p className="shrink-0 text-sm text-[var(--sec)]">{c.estado === 'ANULADA' ? 'Anulada' : 'Registrada'}</p>
              </div>
              <p className="break-words text-sm text-[var(--sec)]">{c.proveedor.razonSocial}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-[var(--sec)]">{c.fecha}</p>
                <p className="cifras-md break-words font-semibold">{formatoBs(c.total)}</p>
              </div>
              {c.estado === 'REGISTRADA' ? (
                <Boton
                  variante="fantasma"
                  onClick={() => setDialogo({ tipo: 'anular', compra: c })}
                  aria-label={`Anular compra N.º ${c.numero}`}
                >
                  Anular
                </Boton>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-md border border-[var(--lin)] md:block">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-[var(--ele)] text-[var(--sec)]">
              <tr>
                <th className="px-3 py-2 font-semibold">N.º</th>
                <th className="px-3 py-2 font-semibold">Fecha</th>
                <th className="px-3 py-2 font-semibold">Proveedor</th>
                <th className="px-3 py-2 font-semibold">Total</th>
                <th className="px-3 py-2 font-semibold">Estado</th>
                <th className="px-3 py-2 font-semibold">Acción</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2">{c.numero}</td>
                  <td className="px-3 py-2">{c.fecha}</td>
                  <td className="px-3 py-2">{c.proveedor.razonSocial}</td>
                  <td className="px-3 py-2">{formatoBs(c.total)}</td>
                  <td className="px-3 py-2">{c.estado === 'ANULADA' ? 'Anulada' : 'Registrada'}</td>
                  <td className="px-3 py-2">
                    {c.estado === 'REGISTRADA' ? (
                      <Boton
                        variante="fantasma"
                        onClick={() => setDialogo({ tipo: 'anular', compra: c })}
                        aria-label={`Anular compra N.º ${c.numero}`}
                      >
                        Anular
                      </Boton>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      {dialogo?.tipo === 'compra' && proveedores.data && fichas.data ? (
        <DialogoCompra proveedores={proveedores.data} productos={fichas.data} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'anular' ? (
        <DialogoAnularCompra compra={dialogo.compra} onCerrar={() => setDialogo(null)} />
      ) : null}
    </div>
  );
}
