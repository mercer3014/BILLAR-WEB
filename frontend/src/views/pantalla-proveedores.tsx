'use client';

import { useState } from 'react';
import { tienePermiso, type ProveedorFicha } from '@taco/shared';
import { DialogoProveedor } from '@/components/productos/dialogo-proveedor';
import { ExportarProveedores } from '@/components/productos/exportar-proveedores';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { useFichas, useProveedores } from '@/hooks/use-inventario';

export function PantallaProveedores() {
  const { usuario } = useSesion();
  const puedeEditar = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'proveedores.editar');

  const proveedores = useProveedores(puedeEditar);
  const fichas = useFichas(puedeEditar);

  const [dialogo, setDialogo] = useState<{ abierto: true; proveedor: ProveedorFicha | null } | null>(null);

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
        <p className="min-w-0 text-sm text-[var(--sec)]">Proveedores, contacto y artículos suministrados.</p>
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
        <p className="py-10 text-center text-sm text-[var(--sec)]">No hay proveedores cargados.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filas.map((p) => (
            <li key={p.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--lin)] px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-[var(--txt)]">{p.razonSocial}</p>
                <p className="break-words text-sm text-[var(--sec)]">
                  {p.nit ? `NIT ${p.nit}` : 'Sin NIT'}
                  {p.telefono ? ` · ${p.telefono}` : ''}
                  {p.estado === 'INACTIVO' ? ' · inactivo' : ''}
                </p>
              </div>
              <BotonIcono
                icono="lapiz"
                etiqueta={`Editar ${p.razonSocial}`}
                onClick={() => setDialogo({ abierto: true, proveedor: p })}
              />
            </li>
          ))}
        </ul>
      )}

      {dialogo && fichas.data ? (
        <DialogoProveedor proveedor={dialogo.proveedor} productos={fichas.data} onCerrar={() => setDialogo(null)} />
      ) : null}
    </div>
  );
}
