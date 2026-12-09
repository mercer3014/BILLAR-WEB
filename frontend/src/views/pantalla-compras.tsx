'use client';

import { useState } from 'react';
import { tienePermiso, type CompraDetalle } from '@taco/shared';
import { formatoStock } from '@/components/productos/apoyo';
import { DialogoAnularCompra, DialogoCompra } from '@/components/productos/dialogo-compra';
import { ExportarCompras } from '@/components/productos/exportar-compras';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { useCompras, useFichas, useProveedores } from '@/hooks/use-inventario';
import { formatoBs } from '@/utils/formato';

type DialogoCompras =
  | { tipo: 'compra' }
  | { tipo: 'anular'; compra: CompraDetalle };

function resumenItems(items: CompraDetalle['items']): string {
  if (items.length === 0) return '—';
  const texto = (item: CompraDetalle['items'][number]) => `${item.nombre} ×${formatoStock(item.cantidadBase)}`;
  if (items.length <= 2) return items.map(texto).join(', ');
  const primeros = items.slice(0, 2).map(texto).join(', ');
  return `${primeros} y ${items.length - 2} más`;
}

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
              <li
                key={c.id}
                className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3"
              >
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-[var(--txt)]">N.º {c.numero}</p>
                    {c.numeroDocumento ? (
                      <p className="text-xs text-[var(--sec)]">Doc. {c.numeroDocumento}</p>
                    ) : null}
                  </div>
                  <span
                    className={[
                      'shrink-0 rounded-xs px-1.5 py-0.5 text-xs font-medium',
                      c.estado === 'ANULADA'
                        ? 'bg-[var(--peligro-suave)] text-[var(--peligro)]'
                        : 'bg-[var(--ele)] text-[var(--sec)]',
                    ].join(' ')}
                  >
                    {c.estado === 'ANULADA' ? 'Anulada' : 'Registrada'}
                  </span>
                </div>
                <p className="break-words text-sm font-medium text-[var(--txt)]">{c.proveedor.razonSocial}</p>
                <p className="break-words text-xs text-[var(--sec)]">{resumenItems(c.items)}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-[var(--sec)]">
                    {c.fecha} · {c.condicion === 'CREDITO' ? 'Crédito' : 'Contado'}
                  </p>
                  <div className="text-right">
                    <p className="cifras-md break-words font-semibold">{formatoBs(c.total)}</p>
                    {c.saldo > 0 ? (
                      <p className="text-xs text-[var(--sec)]">Por pagar: {formatoBs(c.saldo)}</p>
                    ) : null}
                  </div>
                </div>
                {c.estado === 'REGISTRADA' ? (
                  <Boton
                    variante="fantasma"
                    className="self-start"
                    onClick={() => setDialogo({ tipo: 'anular', compra: c })}
                    aria-label={`Anular compra N.º ${c.numero}`}
                  >
                    Anular
                  </Boton>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-md border border-[var(--lin)] bg-[var(--sup)] md:block">
            <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
              <thead className="bg-[var(--ele)] text-[var(--sec)]">
                <tr>
                  <th className="whitespace-nowrap px-3 py-2 font-semibold" scope="col">
                    N.º
                  </th>
                  <th className="whitespace-nowrap px-3 py-2 font-semibold" scope="col">
                    Fecha
                  </th>
                  <th className="px-3 py-2 font-semibold" scope="col">
                    Proveedor
                  </th>
                  <th className="px-3 py-2 font-semibold" scope="col">
                    Productos
                  </th>
                  <th className="whitespace-nowrap px-3 py-2 font-semibold" scope="col">
                    Condición
                  </th>
                  <th className="whitespace-nowrap px-3 py-2 font-semibold" scope="col">
                    Total
                  </th>
                  <th className="whitespace-nowrap px-3 py-2 font-semibold" scope="col">
                    Estado
                  </th>
                  <th className="px-3 py-2 text-right font-semibold" scope="col">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((c) => {
                  const detalleCompleto = c.items
                    .map((item) => `${item.nombre} ×${formatoStock(item.cantidadBase)}`)
                    .join(', ');
                  return (
                    <tr key={c.id} className="border-t border-[var(--lin)] hover:bg-[var(--ele)]/45">
                      <td className="whitespace-nowrap px-3 py-2 align-middle">
                        <span className="font-semibold text-[var(--txt)]">N.º {c.numero}</span>
                        {c.numeroDocumento ? (
                          <span className="block text-xs text-[var(--sec)]">{c.numeroDocumento}</span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-[var(--sec)]">{c.fecha}</td>
                      <td className="px-3 py-2 align-middle font-medium text-[var(--txt)]">
                        {c.proveedor.razonSocial}
                      </td>
                      <td
                        className="px-3 py-2 align-middle text-[var(--sec)]"
                        title={detalleCompleto || undefined}
                      >
                        {resumenItems(c.items)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-[var(--sec)]">
                        <span>{c.condicion === 'CREDITO' ? 'Crédito' : 'Contado'}</span>
                        {c.saldo > 0 ? (
                          <span className="block text-xs text-[var(--sec)]">Saldo {formatoBs(c.saldo)}</span>
                        ) : null}
                      </td>
                      <td className="cifras-sm whitespace-nowrap px-3 py-2 align-middle font-semibold text-[var(--txt)]">
                        {formatoBs(c.total)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle">
                        <span
                          className={[
                            'inline-block rounded-xs px-1.5 py-0.5 text-xs font-medium',
                            c.estado === 'ANULADA'
                              ? 'bg-[var(--peligro-suave)] text-[var(--peligro)]'
                              : 'bg-[var(--ele)] text-[var(--sec)]',
                          ].join(' ')}
                        >
                          {c.estado === 'ANULADA' ? 'Anulada' : 'Registrada'}
                        </span>
                      </td>
                      <td className="px-3 py-1 align-middle text-right">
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
                  );
                })}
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
