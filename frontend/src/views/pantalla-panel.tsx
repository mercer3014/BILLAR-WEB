'use client';

import { useState, type ReactNode } from 'react';
import { esDuenoDeSucursales, tienePermiso } from '@taco/shared';
import { TableroPanel, useAhoraCadaSegundo } from '@/components/panel/tablero-panel';
import { useSesion } from '@/components/providers/contexto-sesion';
import { usePanel } from '@/hooks/use-panel';
import { ErrorApiCliente } from '@/services/api';

export function PantallaPanel() {
  const { usuario } = useSesion();
  const puede =
    usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'reportes.ver');
  const dueno = esDuenoDeSucursales(usuario.permisos, usuario.usuario.esPropietario);
  const [sucursalId, setSucursalId] = useState<string | 'todas' | undefined>(dueno ? 'todas' : undefined);
  const consulta = usePanel(puede ? sucursalId : undefined, puede);
  const ahora = useAhoraCadaSegundo();

  if (!puede) {
    return (
      <Marco>
        <p className="py-16 text-center text-[var(--sec)]">No tienes permiso para ver el panel.</p>
      </Marco>
    );
  }

  return (
    <Marco>
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        {dueno ? (
          <label className="flex min-w-0 flex-col gap-1 sm:max-w-xs sm:flex-1">
            <span className="etiqueta texto-secundario">Sucursal</span>
            <select
              className="min-h-[var(--control-h)] w-full rounded-sm border border-[var(--linf)] bg-[var(--sup)] px-3 text-sm font-semibold text-[var(--txt)]"
              value={sucursalId ?? 'todas'}
              onChange={(e) => setSucursalId(e.target.value === 'todas' ? 'todas' : e.target.value)}
            >
              <option value="todas">Todas</option>
              {usuario.sucursalesDisponibles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm font-semibold">{usuario.sucursal?.nombre}</p>
        )}
        <p className="text-sm text-[var(--sec)]" role="status">
          {consulta.data && ahora ? textoActualizado(consulta.data.actualizadoEn, ahora) : 'Actualizando…'}
        </p>
      </header>

      {consulta.isPending ? <p className="py-16 text-center text-[var(--sec)]">Cargando el panel…</p> : null}

      {consulta.isError ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[var(--sec)]">{mensajeError(consulta.error)}</p>
          <button
            type="button"
            className="min-h-[var(--control-h)] rounded-sm border border-[var(--linf)] px-4 text-sm font-semibold hover:bg-[var(--ele)]"
            onClick={() => void consulta.refetch()}
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {consulta.data ? <TableroPanel panel={consulta.data} ahora={ahora} /> : null}
    </Marco>
  );
}

function Marco({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">{children}</div>;
}

function textoActualizado(iso: string, ahora: Date): string {
  const segundos = Math.max(0, Math.floor((ahora.getTime() - Date.parse(iso)) / 1000));
  if (segundos < 60) return `Actualizado hace ${segundos} s`;
  return `Actualizado hace ${Math.floor(segundos / 60)} min`;
}

function mensajeError(error: unknown): string {
  if (error instanceof ErrorApiCliente && error.codigo === 'SIN_PERMISO') {
    return 'No tienes permiso para ver el panel.';
  }
  return 'No se pudo cargar el panel.';
}
