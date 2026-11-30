'use client';

import { useMemo, useState } from 'react';
import type { FiltrosBitacora } from '@taco/shared';
import { BotonExportarExcel } from '@/components/productos/boton-exportar-excel';
import { Boton } from '@/components/ui/boton';
import { descargarBitacoraExcel } from '@/services/exportar.service';
import { useBitacora, useBitacoraOpciones } from '@/hooks/use-ajustes';
import { formatoFechaHoraCorta } from '@/utils/fecha';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const POR_PAGINA = 25;

export function SeccionBitacora() {
  const [filtros, setFiltros] = useState<FiltrosBitacora>({ pagina: 1, porPagina: POR_PAGINA });
  const [borrador, setBorrador] = useState({ usuarioId: '', accion: '', entidad: '', desde: '', hasta: '' });
  const consulta = useBitacora(filtros, true);
  const opciones = useBitacoraOpciones(
    { desde: filtros.desde, hasta: filtros.hasta },
    true,
  );

  const totalPaginas = useMemo(() => {
    const total = consulta.data?.total ?? 0;
    return Math.max(1, Math.ceil(total / (filtros.porPagina ?? POR_PAGINA)));
  }, [consulta.data?.total, filtros.porPagina]);

  const aplicarFiltros = () => {
    setFiltros({
      pagina: 1,
      porPagina: POR_PAGINA,
      usuarioId: borrador.usuarioId || undefined,
      accion: borrador.accion || undefined,
      entidad: borrador.entidad || undefined,
      desde: borrador.desde || undefined,
      hasta: borrador.hasta || undefined,
    });
  };

  if (consulta.isLoading && !consulta.data) return <EstadoCarga />;
  if (consulta.error) {
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }

  const filas = consulta.data?.datos ?? [];

  return (
    <MarcoAjustes titulo="Bitácora" descripcion="Historial de acciones en la sucursal (solo lectura).">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          aplicarFiltros();
        }}
      >
        <label className="min-w-[10rem] flex-1 sm:max-w-[16rem]">
          <span className="sr-only">Usuario</span>
          <select
            className="h-10 w-full cursor-pointer border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)] hover:border-[var(--txt)]"
            value={borrador.usuarioId}
            onChange={(e) => setBorrador((p) => ({ ...p, usuarioId: e.target.value }))}
          >
            <option value="">Todos los usuarios</option>
            {(opciones.data?.usuarios ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[10rem] flex-1 sm:max-w-[16rem]">
          <span className="sr-only">Acción</span>
          <select
            className="h-10 w-full cursor-pointer border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)] hover:border-[var(--txt)]"
            value={borrador.accion}
            onChange={(e) => setBorrador((p) => ({ ...p, accion: e.target.value }))}
          >
            <option value="">Todas las acciones</option>
            {(opciones.data?.acciones ?? []).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[10rem] flex-1 sm:max-w-[16rem]">
          <span className="sr-only">Entidad</span>
          <select
            className="h-10 w-full cursor-pointer border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)] hover:border-[var(--txt)]"
            value={borrador.entidad}
            onChange={(e) => setBorrador((p) => ({ ...p, entidad: e.target.value }))}
          >
            <option value="">Todas las entidades</option>
            {(opciones.data?.entidades ?? []).map((en) => (
              <option key={en} value={en}>
                {en}
              </option>
            ))}
          </select>
        </label>
        <label className="flex h-10 items-center border border-[var(--linf)] bg-[var(--bg)] text-sm hover:border-[var(--txt)]">
          <span className="pl-2.5 text-xs font-semibold text-[var(--sec)]">Desde</span>
          <input
            type="date"
            className="h-full w-[8.75rem] border-0 bg-transparent px-2 text-sm text-[var(--txt)] outline-none"
            value={borrador.desde}
            onChange={(e) => setBorrador((p) => ({ ...p, desde: e.target.value }))}
          />
        </label>
        <label className="flex h-10 items-center border border-[var(--linf)] bg-[var(--bg)] text-sm hover:border-[var(--txt)]">
          <span className="pl-2.5 text-xs font-semibold text-[var(--sec)]">Hasta</span>
          <input
            type="date"
            className="h-full w-[8.75rem] border-0 bg-transparent px-2 text-sm text-[var(--txt)] outline-none"
            value={borrador.hasta}
            onChange={(e) => setBorrador((p) => ({ ...p, hasta: e.target.value }))}
          />
        </label>
        <div className="flex items-center gap-2">
          <Boton type="submit" variante="primario" className="!min-h-10 !px-4">
            Buscar
          </Boton>
          <BotonExportarExcel
            className="!min-h-10"
            onExportar={() =>
              descargarBitacoraExcel({
                usuarioId: filtros.usuarioId,
                accion: filtros.accion,
                entidad: filtros.entidad,
                desde: filtros.desde,
                hasta: filtros.hasta,
              })
            }
          />
        </div>
      </form>

      <div className="border border-[var(--linf)] bg-[var(--sup)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[38rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--lin)] bg-[var(--ele)]">
                <th scope="col" className="etiqueta px-3 py-2.5 text-left text-[var(--sec)]">
                  Fecha
                </th>
                <th scope="col" className="etiqueta px-3 py-2.5 text-left text-[var(--sec)]">
                  Usuario
                </th>
                <th scope="col" className="etiqueta px-3 py-2.5 text-left text-[var(--sec)]">
                  Acción · Módulo
                </th>
                <th scope="col" className="etiqueta px-3 py-2.5 text-left text-[var(--sec)]">
                  Detalle
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--lin)]">
              {filas.map((e) => (
                <tr key={e.id} className="h-11 hover:bg-[var(--ele)]/40">
                  <td className="cifras-sm whitespace-nowrap px-3 py-2 text-[var(--sec)]">
                    {formatoFechaHoraCorta(e.fecha)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-semibold text-[var(--txt)]">
                    {e.usuario ?? 'Sistema'}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-semibold text-[var(--txt)]">{e.accion}</span>
                    <span className="block text-xs text-[var(--sec)]">
                      {e.modulo}
                      {e.entidad ? ` · ${e.entidad}` : ''}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-[var(--sec)]">{e.descripcion ?? '—'}</td>
                </tr>
              ))}
              {filas.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-sm text-[var(--sec)]">
                    No hay entradas con estos filtros.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lin)] bg-[var(--ele)] px-3 py-2">
          <p className="text-xs text-[var(--sec)]">
            {consulta.data?.total ?? 0} registro{(consulta.data?.total ?? 0) === 1 ? '' : 's'} · Página {filtros.pagina}{' '}
            de {totalPaginas}
          </p>
          <div className="flex gap-1.5">
            <Boton
              variante="secundario"
              className="!px-3"
              disabled={(filtros.pagina ?? 1) <= 1 || consulta.isFetching}
              onClick={() => setFiltros((f) => ({ ...f, pagina: Math.max(1, (f.pagina ?? 1) - 1) }))}
            >
              Anterior
            </Boton>
            <Boton
              variante="secundario"
              className="!px-3"
              disabled={(filtros.pagina ?? 1) >= totalPaginas || consulta.isFetching}
              onClick={() => setFiltros((f) => ({ ...f, pagina: (f.pagina ?? 1) + 1 }))}
            >
              Siguiente
            </Boton>
          </div>
        </footer>
      </div>
    </MarcoAjustes>
  );
}