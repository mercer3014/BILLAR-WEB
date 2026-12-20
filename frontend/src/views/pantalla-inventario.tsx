'use client';

import { useMemo, useState } from 'react';
import { EVENTOS_INVENTARIO, tienePermiso, type FichaProducto } from '@taco/shared';
import { DialogoMerma } from '@/components/mermas/dialogo-merma';
import { coincideProducto, formatoStock } from '@/components/productos/apoyo';
import { DialogoAjuste } from '@/components/productos/dialogo-ajuste';
import { DialogoConteo } from '@/components/productos/dialogo-conteo';
import { DialogoKardex } from '@/components/productos/dialogo-kardex';
import { ExportarInventario } from '@/components/productos/exportar-inventario';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { useAlertas, useFichas, useInvalidarInventario } from '@/hooks/use-inventario';
import { useTiempoReal } from '@/hooks/use-tiempo-real';
import { formatoBs } from '@/utils/formato';

type DialogoInventario =
  | { tipo: 'ajuste'; ficha: FichaProducto }
  | { tipo: 'merma'; productoId?: string }
  | { tipo: 'conteo' }
  | { tipo: 'kardex'; ficha: FichaProducto };

const EVENTOS_INV = [EVENTOS_INVENTARIO.cambio];

export function PantallaInventario() {
  const { usuario } = useSesion();
  const puedeStock = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'inventario.ajustar');
  const puedeMerma = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'inventario.merma');
  const puedeEntrar = puedeStock || puedeMerma;

  const invalidar = useInvalidarInventario();
  useTiempoReal(EVENTOS_INV, invalidar, usuario.sucursal?.id);

  const fichas = useFichas(puedeEntrar);
  const alertas = useAlertas(puedeEntrar);

  const [busqueda, setBusqueda] = useState('');
  const [dialogo, setDialogo] = useState<DialogoInventario | null>(null);

  const idsAlerta = useMemo(() => new Set((alertas.data ?? []).map((a) => a.id)), [alertas.data]);
  const conStock = useMemo(
    () => (fichas.data ?? []).filter((p) => p.controlaStock && coincideProducto(p, busqueda)),
    [fichas.data, busqueda],
  );

  if (!puedeEntrar) {
    return (
      <div className="flex min-w-0 flex-1 flex-col px-3 py-12 text-center sm:px-4">
        <p className="text-[var(--sec)]">No tienes permiso para gestionar el inventario en esta sucursal.</p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="text-sm text-[var(--sec)]">Existencias, alertas de mínimo, ajustes, conteo y kardex.</p>
        {alertas.data && alertas.data.length > 0 ? (
          <p className="text-sm font-semibold text-[var(--ocupada)]" role="status">
            {alertas.data.length} {alertas.data.length === 1 ? 'producto' : 'productos'} en o bajo el mínimo
          </p>
        ) : null}
      </div>

      {fichas.error ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
          <p className="text-[var(--sec)]">{fichas.error.message}</p>
          <Boton variante="primario" onClick={() => void fichas.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : !fichas.data ? (
        <div className="h-64 rounded-md bg-[var(--ele)]" aria-busy="true" aria-label="Cargando inventario" />
      ) : (
        <>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full min-w-0 sm:w-auto sm:min-w-[12rem] sm:flex-1">
              <CampoTexto etiqueta="Buscar producto" buscador valor={busqueda} onCambio={setBusqueda} autoComplete="off" />
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <ExportarInventario
                visible={puedeStock}
                filtro={{
                  buscar: busqueda.trim() || undefined,
                  categoria: undefined,
                  estado: 'ACTIVO',
                  soloBajos: undefined,
                }}
              />
            {puedeMerma ? (
              <Boton variante="secundario" onClick={() => setDialogo({ tipo: 'merma' })}>
                Registrar merma
              </Boton>
            ) : null}
            {puedeStock ? (
              <Boton variante="primario" onClick={() => setDialogo({ tipo: 'conteo' })}>
                Conteo físico
              </Boton>
            ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {alertas.error ? <p className="text-sm text-[var(--ocupada)]">{alertas.error.message}</p> : null}
            {alertas.data && alertas.data.length > 0 ? (
              <ul className="flex flex-col gap-1.5 rounded-md border border-[var(--ocupada)] p-3">
                {alertas.data.map((a) => (
                  <li key={a.id} className="min-w-0 break-words text-sm">
                    <span className="font-semibold text-[var(--ocupada)]">{a.nombre}</span>
                    <span className="text-[var(--sec)]">
                      {' '}
                      · stock {formatoStock(a.stock)} · mínimo {formatoStock(a.stockMinimo)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--sec)]">Ningún producto está en o bajo su mínimo.</p>
            )}

            {conStock.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--sec)]">No hay productos con control de stock.</p>
            ) : (
              <>
              <ul className="flex flex-col gap-2 md:hidden">
                {conStock.map((p) => (
                  <li
                    key={p.id}
                    className={[
                      'flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] p-3',
                      idsAlerta.has(p.id) ? 'bg-[var(--sup)]' : '',
                    ].join(' ')}
                  >
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{p.nombre}</p>
                      <p className="text-sm text-[var(--sec)]">{p.codigo}</p>
                    </div>
                    <dl className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                      <div className="min-w-0">
                        <dt className="etiqueta text-[var(--sec)]">Stock</dt>
                        <dd className="break-words">
                          {formatoStock(p.stock)} {p.unidad.abreviatura}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="etiqueta text-[var(--sec)]">Mínimo</dt>
                        <dd className="break-words">{formatoStock(p.stockMinimo)}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="etiqueta text-[var(--sec)]">Costo</dt>
                        <dd className="break-words">{formatoBs(p.costo)}</dd>
                      </div>
                    </dl>
                    <div className="flex flex-wrap gap-2">
                      <Boton
                        variante="fantasma"
                        onClick={() => setDialogo({ tipo: 'kardex', ficha: p })}
                        aria-label={`Kardex de ${p.nombre}`}
                      >
                        Kardex
                      </Boton>
                      {puedeMerma ? (
                        <Boton
                          variante="fantasma"
                          onClick={() => setDialogo({ tipo: 'merma', productoId: p.id })}
                          aria-label={`Registrar merma de ${p.nombre}`}
                        >
                          Merma
                        </Boton>
                      ) : null}
                      {puedeStock ? (
                        <Boton
                          variante="secundario"
                          onClick={() => setDialogo({ tipo: 'ajuste', ficha: p })}
                          aria-label={`Ajustar stock de ${p.nombre}`}
                        >
                          Ajustar
                        </Boton>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto rounded-md border border-[var(--lin)] md:block">
                <table className="w-full min-w-[40rem] text-left text-sm">
                  <thead className="bg-[var(--ele)] text-[var(--sec)]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Producto</th>
                      <th className="px-3 py-2 font-semibold">Stock</th>
                      <th className="px-3 py-2 font-semibold">Mínimo</th>
                      <th className="px-3 py-2 font-semibold">Costo</th>
                      <th className="px-3 py-2 font-semibold">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conStock.map((p) => (
                      <tr key={p.id} className={idsAlerta.has(p.id) ? 'bg-[var(--sup)]' : undefined}>
                        <td className="px-3 py-2">
                          <span className="font-semibold">{p.nombre}</span>
                          <span className="text-[var(--sec)]"> · {p.codigo}</span>
                        </td>
                        <td className="px-3 py-2">
                          {formatoStock(p.stock)} {p.unidad.abreviatura}
                        </td>
                        <td className="px-3 py-2">{formatoStock(p.stockMinimo)}</td>
                        <td className="px-3 py-2">{formatoBs(p.costo)}</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1">
                            <Boton
                              variante="fantasma"
                              onClick={() => setDialogo({ tipo: 'kardex', ficha: p })}
                              aria-label={`Kardex de ${p.nombre}`}
                            >
                              Kardex
                            </Boton>
                            {puedeMerma ? (
                              <Boton
                                variante="fantasma"
                                onClick={() => setDialogo({ tipo: 'merma', productoId: p.id })}
                                aria-label={`Registrar merma de ${p.nombre}`}
                              >
                                Merma
                              </Boton>
                            ) : null}
                            {puedeStock ? (
                              <Boton
                                variante="secundario"
                                onClick={() => setDialogo({ tipo: 'ajuste', ficha: p })}
                                aria-label={`Ajustar stock de ${p.nombre}`}
                              >
                                Ajustar
                              </Boton>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </>
      )}

      {dialogo?.tipo === 'ajuste' ? (
        <DialogoAjuste producto={dialogo.ficha} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'merma' ? (
        <DialogoMerma productoInicialId={dialogo.productoId} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'conteo' && fichas.data ? (
        <DialogoConteo productos={fichas.data} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'kardex' ? (
        <DialogoKardex producto={dialogo.ficha} onCerrar={() => setDialogo(null)} />
      ) : null}
    </div>
  );
}
