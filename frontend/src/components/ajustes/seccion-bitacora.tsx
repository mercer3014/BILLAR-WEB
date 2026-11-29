'use client';

import { useMemo, useState } from 'react';
import type { FiltrosBitacora } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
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
      <p className="etiqueta texto-secundario">Filtros</p>
      <form
        className="grid gap-3 border border-[var(--linf)] bg-[var(--sup)] p-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          aplicarFiltros();
        }}
      >
        <label className="flex min-h-[44px] flex-col gap-1 text-sm">
          <span className="etiqueta texto-secundario">Usuario</span>
          <select
            className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
            value={borrador.usuarioId}
            onChange={(e) => setBorrador((p) => ({ ...p, usuarioId: e.target.value }))}
          >
            <option value="">Todos</option>
            {(opciones.data?.usuarios ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-[44px] flex-col gap-1 text-sm">
          <span className="etiqueta texto-secundario">Acción</span>
          <select
            className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
            value={borrador.accion}
            onChange={(e) => setBorrador((p) => ({ ...p, accion: e.target.value }))}
          >
            <option value="">Todas</option>
            {(opciones.data?.acciones ?? []).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-[44px] flex-col gap-1 text-sm">
          <span className="etiqueta texto-secundario">Entidad</span>
          <select
            className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
            value={borrador.entidad}
            onChange={(e) => setBorrador((p) => ({ ...p, entidad: e.target.value }))}
          >
            <option value="">Todas</option>
            {(opciones.data?.entidades ?? []).map((en) => (
              <option key={en} value={en}>
                {en}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-[44px] flex-col gap-1 text-sm">
          <span className="etiqueta texto-secundario">Desde</span>
          <input
            type="date"
            className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
            value={borrador.desde}
            onChange={(e) => setBorrador((p) => ({ ...p, desde: e.target.value }))}
          />
        </label>
        <label className="flex min-h-[44px] flex-col gap-1 text-sm">
          <span className="etiqueta texto-secundario">Hasta</span>
          <input
            type="date"
            className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
            value={borrador.hasta}
            onChange={(e) => setBorrador((p) => ({ ...p, hasta: e.target.value }))}
          />
        </label>
        <div className="flex items-end">
          <Boton type="submit" variante="primario" className="w-full sm:w-auto">
            Buscar
          </Boton>
        </div>
      </form>

      <p className="text-sm text-[var(--sec)]">
        {consulta.data?.total ?? 0} registro{(consulta.data?.total ?? 0) === 1 ? '' : 's'} · Página {filtros.pagina} de{' '}
        {totalPaginas}
      </p>

      <ul className="divide-y divide-[var(--lin)] border border-[var(--linf)] bg-[var(--sup)]">
        {filas.map((e) => (
          <li key={e.id} className="px-4 py-3 text-sm">
            <p className="font-semibold text-[var(--txt)]">
              {formatoFechaHoraCorta(e.fecha)} · {e.accion}
            </p>
            <p className="text-[var(--sec)]">
              {e.usuario ?? 'Sistema'} · {e.modulo}
              {e.entidad ? ` · ${e.entidad}` : ''}
            </p>
            {e.descripcion ? <p className="mt-1 text-[var(--txt)]">{e.descripcion}</p> : null}
          </li>
        ))}
        {filas.length === 0 ? (
          <li className="px-4 py-8 text-center text-[var(--sec)]">No hay entradas con estos filtros.</li>
        ) : null}
      </ul>

      <div className="flex flex-wrap justify-between gap-3">
        <Boton
          variante="secundario"
          disabled={(filtros.pagina ?? 1) <= 1 || consulta.isFetching}
          onClick={() => setFiltros((f) => ({ ...f, pagina: Math.max(1, (f.pagina ?? 1) - 1) }))}
        >
          Anterior
        </Boton>
        <Boton
          variante="secundario"
          disabled={(filtros.pagina ?? 1) >= totalPaginas || consulta.isFetching}
          onClick={() => setFiltros((f) => ({ ...f, pagina: (f.pagina ?? 1) + 1 }))}
        >
          Siguiente
        </Boton>
      </div>
    </MarcoAjustes>
  );
}