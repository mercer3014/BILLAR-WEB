'use client';

import { useState } from 'react';
import { tienePermiso, type ProveedorFicha } from '@taco/shared';
import { mensajeDe } from '@/components/productos/apoyo';
import { DialogoProveedor } from '@/components/productos/dialogo-proveedor';
import { ExportarProveedores } from '@/components/productos/exportar-proveedores';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { avisar, confirmar } from '@/components/ui/dialogo';
import { useFichas, useInvalidarInventario, useProveedores } from '@/hooks/use-inventario';
import { eliminarProveedor } from '@/services/inventario.service';

function resumenProductos(productos: ProveedorFicha['productos']): string {
  if (productos.length === 0) return '—';
  if (productos.length <= 2) return productos.map((pr) => pr.nombre).join(', ');
  const primeros = productos
    .slice(0, 2)
    .map((pr) => pr.nombre)
    .join(', ');
  return `${primeros} y ${productos.length - 2} más`;
}

export function PantallaProveedores() {
  const { usuario } = useSesion();
  const puedeEditar = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'proveedores.editar');

  const proveedores = useProveedores(puedeEditar);
  const fichas = useFichas(puedeEditar);
  const invalidar = useInvalidarInventario();

  const [dialogo, setDialogo] = useState<{ abierto: true; proveedor: ProveedorFicha | null } | null>(null);

  const eliminar = async (proveedor: ProveedorFicha) => {
    const seguro = await confirmar({
      titulo: 'Eliminar proveedor',
      mensaje: `${proveedor.razonSocial} dejará de aparecer en las compras nuevas.`,
      confirmarTexto: 'Eliminar',
    });
    if (!seguro) return;
    try {
      await eliminarProveedor(proveedor.id);
      invalidar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se eliminó', mensaje: mensajeDe(err) });
    }
  };

  if (!puedeEditar) {
    return (
      <div className="flex min-w-0 flex-1 flex-col px-3 py-12 text-center sm:px-4">
        <p className="text-[var(--sec)]">No tienes permiso para gestionar proveedores en esta sucursal.</p>
      </div>
    );
  }

  const filas = proveedores.data ?? [];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="min-w-0 text-sm text-[var(--sec)]">Proveedores, contacto y productos que suministran.</p>
        <div className="flex flex-wrap gap-2">
          <ExportarProveedores visible={puedeEditar} />
          <Boton variante="primario" onClick={() => setDialogo({ abierto: true, proveedor: null })}>
            Nuevo proveedor
          </Boton>
        </div>
      </div>

      {proveedores.isPending ? (
        <div className="h-40 rounded-md bg-[var(--ele)]" aria-busy="true" aria-label="Cargando proveedores" />
      ) : proveedores.error ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center" role="alert">
          <p className="text-[var(--sec)]">{proveedores.error.message}</p>
          <Boton variante="primario" onClick={() => void proveedores.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : filas.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--sec)]">Todavía no hay proveedores registrados.</p>
      ) : (
        <>
          {/* Vista en teléfono: filas apiladas */}
          <ul className="flex flex-col gap-2 md:hidden">
            {filas.map((p) => (
              <li
                key={p.id}
                className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-3"
              >
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="break-words font-semibold text-[var(--txt)]">{p.razonSocial}</p>
                      {p.estado === 'INACTIVO' ? (
                        <span className="rounded-xs bg-[var(--ele)] px-1.5 py-0.5 text-xs text-[var(--sec)]">
                          Inactivo
                        </span>
                      ) : null}
                    </div>
                    {p.contacto ? <p className="break-words text-xs text-[var(--sec)]">{p.contacto}</p> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <BotonIcono
                      icono="lapiz"
                      etiqueta={`Editar ${p.razonSocial}`}
                      onClick={() => setDialogo({ abierto: true, proveedor: p })}
                    />
                    <BotonIcono
                      icono="basurero"
                      etiqueta={`Eliminar ${p.razonSocial}`}
                      peligro
                      onClick={() => void eliminar(p)}
                    />
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                  <div className="min-w-0">
                    <dt className="etiqueta-campo">NIT</dt>
                    <dd className="break-words text-[var(--txt)]">{p.nit ?? '—'}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="etiqueta-campo">Teléfono</dt>
                    <dd className="break-words text-[var(--txt)]">{p.telefono ?? '—'}</dd>
                  </div>
                  {p.correo ? (
                    <div className="col-span-2 min-w-0">
                      <dt className="etiqueta-campo">Correo</dt>
                      <dd className="break-all text-[var(--txt)]">{p.correo}</dd>
                    </div>
                  ) : null}
                  {p.direccion ? (
                    <div className="col-span-2 min-w-0">
                      <dt className="etiqueta-campo">Dirección</dt>
                      <dd className="break-words text-[var(--txt)]">{p.direccion}</dd>
                    </div>
                  ) : null}
                  <div className="col-span-2 min-w-0">
                    <dt className="etiqueta-campo">Productos</dt>
                    <dd className="break-words text-[var(--sec)]">
                      {p.productos.length > 0 ? p.productos.map((pr) => pr.nombre).join(', ') : '—'}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

          {/* Vista en escritorio y tablet: tabla con columnas */}
          <div className="hidden overflow-x-auto rounded-md border border-[var(--lin)] bg-[var(--sup)] md:block">
            <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
              <thead className="bg-[var(--ele)] text-[var(--sec)]">
                <tr>
                  <th className="px-3 py-2 font-semibold" scope="col">
                    Nombre
                  </th>
                  <th className="whitespace-nowrap px-3 py-2 font-semibold" scope="col">
                    NIT
                  </th>
                  <th className="whitespace-nowrap px-3 py-2 font-semibold" scope="col">
                    Teléfono
                  </th>
                  <th className="px-3 py-2 font-semibold" scope="col">
                    Correo
                  </th>
                  <th className="px-3 py-2 font-semibold" scope="col">
                    Dirección
                  </th>
                  <th className="px-3 py-2 font-semibold" scope="col">
                    Productos
                  </th>
                  <th className="w-24 px-3 py-2 text-right font-semibold" scope="col">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((p) => {
                  const todosLosProductos = p.productos.map((pr) => pr.nombre).join(', ');
                  return (
                    <tr
                      key={p.id}
                      className="cursor-pointer border-t border-[var(--lin)] hover:bg-[var(--ele)]/45"
                      onClick={() => setDialogo({ abierto: true, proveedor: p })}
                    >
                      <td className="px-3 py-2 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--txt)]">{p.razonSocial}</span>
                          {p.estado === 'INACTIVO' ? (
                            <span className="rounded-xs bg-[var(--ele)] px-1.5 py-0.5 text-xs text-[var(--sec)]">
                              Inactivo
                            </span>
                          ) : null}
                        </div>
                        {p.contacto ? <span className="block text-xs text-[var(--sec)]">{p.contacto}</span> : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-[var(--sec)]">
                        {p.nit ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-[var(--sec)]">
                        {p.telefono ?? '—'}
                      </td>
                      <td className="break-all px-3 py-2 align-middle text-[var(--sec)]">
                        {p.correo ?? '—'}
                      </td>
                      <td className="px-3 py-2 align-middle text-[var(--sec)]">
                        {p.direccion ?? '—'}
                      </td>
                      <td
                        className="px-3 py-2 align-middle text-[var(--sec)]"
                        title={todosLosProductos || undefined}
                      >
                        {resumenProductos(p.productos)}
                      </td>
                      <td className="px-2 py-1 align-middle" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-0.5">
                          <BotonIcono
                            icono="lapiz"
                            etiqueta={`Editar ${p.razonSocial}`}
                            onClick={() => setDialogo({ abierto: true, proveedor: p })}
                          />
                          <BotonIcono
                            icono="basurero"
                            etiqueta={`Eliminar ${p.razonSocial}`}
                            peligro
                            onClick={() => void eliminar(p)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {dialogo ? (
        <DialogoProveedor
          proveedor={dialogo.proveedor}
          productos={fichas.data ?? []}
          onCerrar={() => setDialogo(null)}
        />
      ) : null}
    </div>
  );
}
