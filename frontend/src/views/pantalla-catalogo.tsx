'use client';

import { useMemo, useState } from 'react';
import { tienePermiso, type FichaProducto } from '@taco/shared';
import { CLASE_SELECT, coincideProducto } from '@/components/productos/apoyo';
import { BotonExportarExcel } from '@/components/productos/boton-exportar-excel';
import { DialogoCategoria } from '@/components/productos/dialogo-categoria';
import { DialogoProducto } from '@/components/productos/dialogo-producto';
import {
  InterruptorVistaCatalogo,
  useVistaCatalogo,
  VistaCatalogoProductos,
} from '@/components/productos/vista-catalogo-productos';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { useAlertas, useCategorias, useFichas, useUnidades } from '@/hooks/use-inventario';
import { descargarProductosExcel } from '@/services/exportar.service';

type DialogoCatalogo =
  | { tipo: 'producto'; ficha: FichaProducto | null }
  | { tipo: 'categorias' };

export function PantallaCatalogo() {
  const { usuario } = useSesion();
  const puedeCatalogo = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'productos.editar');

  const fichas = useFichas(puedeCatalogo);
  const categorias = useCategorias(puedeCatalogo);
  const unidades = useUnidades(puedeCatalogo);
  const alertas = useAlertas(puedeCatalogo);

  const [vista, setVista] = useVistaCatalogo();
  const [busqueda, setBusqueda] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [dialogo, setDialogo] = useState<DialogoCatalogo | null>(null);

  const idsAlerta = useMemo(() => new Set((alertas.data ?? []).map((a) => a.id)), [alertas.data]);
  const filtrados = useMemo(
    () => (fichas.data ?? []).filter((p) => coincideProducto(p, busqueda, categoriaId)),
    [fichas.data, busqueda, categoriaId],
  );

  if (!puedeCatalogo) {
    return (
      <div className="flex min-w-0 flex-1 flex-col px-4 py-16 text-center lg:px-6">
        <p className="text-[var(--sec)]">No tienes permiso para gestionar el catálogo en esta sucursal.</p>
      </div>
    );
  }

  const error = fichas.error ?? categorias.error ?? unidades.error;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 lg:px-6 lg:py-[18px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-[var(--sec)]">Productos, precios y categorías de esta sucursal.</p>
        {alertas.data && alertas.data.length > 0 ? (
          <p className="text-sm font-semibold text-[var(--ocupada)]" role="status">
            {alertas.data.length} {alertas.data.length === 1 ? 'producto' : 'productos'} en o bajo el mínimo
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center" role="alert">
          <p className="text-[var(--sec)]">{error.message}</p>
          <Boton
            variante="primario"
            onClick={() => {
              void fichas.refetch();
              void categorias.refetch();
              void unidades.refetch();
            }}
          >
            Reintentar
          </Boton>
        </div>
      ) : !fichas.data || !categorias.data || !unidades.data ? (
        <div className="h-64 bg-[var(--ele)]" aria-busy="true" aria-label="Cargando catálogo" />
      ) : (
        <>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full min-w-0 sm:w-auto sm:min-w-[12rem] sm:flex-1">
              <CampoTexto etiqueta="Buscar producto" buscador valor={busqueda} onCambio={setBusqueda} autoComplete="off" />
            </div>
            <label className="w-full min-w-0 max-w-full sm:w-56">
              <span className="sr-only">Categoría</span>
              <select className={CLASE_SELECT} value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
                <option value="">Todas las categorías</option>
                {categorias.data.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <InterruptorVistaCatalogo vista={vista} onCambiar={setVista} />
              <BotonExportarExcel
                onExportar={() =>
                  descargarProductosExcel({
                    buscar: busqueda.trim() || undefined,
                    categoria: categoriaId || undefined,
                    estado: 'ACTIVO',
                    soloBajos: undefined,
                  })
                }
              />
              <Boton variante="secundario" onClick={() => setDialogo({ tipo: 'categorias' })}>
                Categorías
              </Boton>
              <Boton variante="primario" onClick={() => setDialogo({ tipo: 'producto', ficha: null })}>
                Nuevo producto
              </Boton>
            </div>
          </div>

          {filtrados.length === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--sec)]">No hay productos con ese filtro.</p>
          ) : (
            <VistaCatalogoProductos
              productos={filtrados}
              alertas={idsAlerta}
              vista={vista}
              puedeEditar={puedeCatalogo}
              onEditar={(p) => setDialogo({ tipo: 'producto', ficha: p })}
              onEliminado={() => void fichas.refetch()}
            />
          )}
        </>
      )}

      {dialogo?.tipo === 'producto' && categorias.data && unidades.data && fichas.data ? (
        <DialogoProducto
          ficha={dialogo.ficha}
          categorias={categorias.data}
          unidades={unidades.data}
          productos={fichas.data}
          onCerrar={() => setDialogo(null)}
        />
      ) : null}
      {dialogo?.tipo === 'categorias' && categorias.data ? (
        <DialogoCategoria categorias={categorias.data} onCerrar={() => setDialogo(null)} />
      ) : null}
    </div>
  );
}
