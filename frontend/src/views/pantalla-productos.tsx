'use client';

import Image from 'next/image';
import { useId, useMemo, useState } from 'react';
import { useFlechasPestanas } from '@/hooks/use-pestanas-teclado';
import { tienePermiso, type CodigoPermiso, type CompraDetalle, type FichaProducto, type ProveedorFicha } from '@taco/shared';
import { DialogoAnularCompra, DialogoCompra } from '@/components/productos/dialogo-compra';
import { DialogoAjuste } from '@/components/productos/dialogo-ajuste';
import { DialogoCategoria } from '@/components/productos/dialogo-categoria';
import { DialogoConteo } from '@/components/productos/dialogo-conteo';
import { DialogoKardex } from '@/components/productos/dialogo-kardex';
import { DialogoProducto } from '@/components/productos/dialogo-producto';
import { DialogoProveedor } from '@/components/productos/dialogo-proveedor';
import { CLASE_SELECT, formatoStock, normalizar } from '@/components/productos/apoyo';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import {
  useAlertas,
  useCategorias,
  useCompras,
  useFichas,
  useProveedores,
  useUnidades,
} from '@/hooks/use-inventario';
import { BotonExportarExcel } from '@/components/productos/boton-exportar-excel';
import { ExportarCompras } from '@/components/productos/exportar-compras';
import { ExportarInventario } from '@/components/productos/exportar-inventario';
import { ExportarProveedores } from '@/components/productos/exportar-proveedores';
import { descargarProductosExcel } from '@/services/exportar.service';
import { formatoBs } from '@/utils/formato';

type Pestana = 'catalogo' | 'inventario' | 'compras' | 'proveedores';

type Dialogo =
  | { tipo: 'producto'; ficha: FichaProducto | null }
  | { tipo: 'categorias' }
  | { tipo: 'ajuste'; ficha: FichaProducto }
  | { tipo: 'conteo' }
  | { tipo: 'kardex'; ficha: FichaProducto }
  | { tipo: 'compra' }
  | { tipo: 'anular'; compra: CompraDetalle }
  | { tipo: 'proveedor'; proveedor: ProveedorFicha | null };

const PESTANAS: { id: Pestana; etiqueta: string }[] = [
  { id: 'catalogo', etiqueta: 'Catálogo' },
  { id: 'inventario', etiqueta: 'Inventario' },
  { id: 'compras', etiqueta: 'Compras' },
  { id: 'proveedores', etiqueta: 'Proveedores' },
];

export function PantallaProductos() {
  const { usuario } = useSesion();
  const puede = (codigo: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo);
  const puedeCatalogo = puede('productos.editar');
  const puedeStock = puede('inventario.ajustar');
  const puedeCompras = puede('compras.registrar');
  const puedeProveedores = puede('proveedores.editar');

  const fichas = useFichas();
  const categorias = useCategorias();
  const unidades = useUnidades();
  const alertas = useAlertas();
  const compras = useCompras();
  const proveedores = useProveedores();

  const [pestana, setPestana] = useState<Pestana>('catalogo');
  const [vista, setVista] = useState<'grilla' | 'lista'>('grilla');
  const [busqueda, setBusqueda] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);

  const idBase = useId();
  const idTab = (p: Pestana) => `${idBase}-tab-${p}`;
  const idPanel = (p: Pestana) => `${idBase}-panel-${p}`;
  const onFlechasPestana = useFlechasPestanas(
    PESTANAS.map((p) => p.id),
    pestana,
    setPestana,
  );

  const idsAlerta = useMemo(() => new Set((alertas.data ?? []).map((a) => a.id)), [alertas.data]);
  const filtrados = useMemo(
    () => (fichas.data ?? []).filter((p) => coincide(p, busqueda, pestana === 'catalogo' ? categoriaId : '')),
    [fichas.data, busqueda, categoriaId, pestana],
  );
  const conStock = filtrados.filter((p) => p.controlaStock);

  const error = fichas.error ?? categorias.error ?? unidades.error;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 lg:px-6 lg:py-[18px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--sec)]">Catálogo, stock, compras y proveedores de esta sucursal.</p>
        </div>
        {alertas.data && alertas.data.length > 0 ? (
          <p className="text-sm font-semibold text-[var(--ocupada)]" role="status">
            {alertas.data.length} {alertas.data.length === 1 ? 'producto' : 'productos'} en o bajo el mínimo
          </p>
        ) : null}
      </div>

      <FilaDesplazable etiqueta="Secciones de productos">
        <div className="flex flex-nowrap gap-2" role="tablist" aria-label="Secciones de productos">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              id={idTab(p.id)}
              type="button"
              role="tab"
              aria-selected={pestana === p.id}
              aria-controls={idPanel(p.id)}
              tabIndex={pestana === p.id ? 0 : -1}
              className={[
                'min-h-[44px] shrink-0 whitespace-nowrap px-4 text-sm font-semibold',
                pestana === p.id
                  ? 'bg-[var(--txt)] text-[var(--bg)]'
                  : 'border border-[var(--linf)] text-[var(--txt)]',
              ].join(' ')}
              onClick={() => setPestana(p.id)}
              onKeyDown={onFlechasPestana}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
      </FilaDesplazable>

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
        <div className="h-64 bg-[var(--ele)]" aria-busy="true" aria-label="Cargando productos" />
      ) : (
        <>
          <div
            role="tabpanel"
            id={idPanel(pestana)}
            aria-labelledby={idTab(pestana)}
            tabIndex={0}
            className="flex min-w-0 flex-col gap-4 outline-none"
          >
          {pestana === 'catalogo' || pestana === 'inventario' ? (
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1 sm:min-w-[12rem]">
                <CampoTexto
                  etiqueta="Buscar"
                  valor={busqueda}
                  onCambio={setBusqueda}
                  autoComplete="off"
                />
              </div>
              {pestana === 'catalogo' ? (
                <label className="flex min-w-[12rem] flex-col gap-1.5">
                  <span className="etiqueta texto-secundario">Categoría</span>
                  <select className={CLASE_SELECT} value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
                    <option value="">Todas</option>
                    {categorias.data.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {pestana === 'catalogo' ? (
                <div className="flex gap-2" role="group" aria-label="Vista del catálogo">
                  <Boton
                    variante={vista === 'grilla' ? 'primario' : 'secundario'}
                    aria-pressed={vista === 'grilla'}
                    onClick={() => setVista('grilla')}
                  >
                    Grilla
                  </Boton>
                  <Boton
                    variante={vista === 'lista' ? 'primario' : 'secundario'}
                    aria-pressed={vista === 'lista'}
                    onClick={() => setVista('lista')}
                  >
                    Lista
                  </Boton>
                </div>
              ) : null}
              {pestana === 'catalogo' && (puedeCatalogo || puedeStock) ? (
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
              ) : null}
              {pestana === 'catalogo' && puedeCatalogo ? (
                <>
                  <Boton variante="secundario" onClick={() => setDialogo({ tipo: 'categorias' })}>
                    Categorías
                  </Boton>
                  <Boton variante="primario" onClick={() => setDialogo({ tipo: 'producto', ficha: null })}>
                    Nuevo producto
                  </Boton>
                </>
              ) : null}
              {pestana === 'inventario' && (puedeCatalogo || puedeStock) ? (
                <ExportarInventario
                  visible
                  filtro={{
                    buscar: busqueda.trim() || undefined,
                    categoria: undefined,
                    estado: 'ACTIVO',
                    soloBajos: undefined,
                  }}
                />
              ) : null}
              {pestana === 'inventario' && puedeStock ? (
                <Boton variante="primario" onClick={() => setDialogo({ tipo: 'conteo' })}>
                  Conteo físico
                </Boton>
              ) : null}
            </div>
          ) : null}

          {pestana === 'catalogo' ? (
            filtrados.length === 0 ? (
              <Vacio texto="No hay productos con ese filtro." />
            ) : vista === 'grilla' ? (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
                {filtrados.map((p) => (
                  <li key={p.id}>
                    <Tarjeta
                      producto={p}
                      alerta={idsAlerta.has(p.id)}
                      puedeEditar={puedeCatalogo}
                      onEditar={() => setDialogo({ tipo: 'producto', ficha: p })}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <TablaProductos
                productos={filtrados}
                alertas={idsAlerta}
                puedeEditar={puedeCatalogo}
                onEditar={(p) => setDialogo({ tipo: 'producto', ficha: p })}
              />
            )
          ) : null}

          {pestana === 'inventario' ? (
            <Inventario
              productos={conStock}
              alertas={alertas.data ?? []}
              puedeAjustar={puedeStock}
              onAjuste={(p) => setDialogo({ tipo: 'ajuste', ficha: p })}
              onKardex={(p) => setDialogo({ tipo: 'kardex', ficha: p })}
              error={alertas.error?.message}
            />
          ) : null}

          {pestana === 'compras' ? (
            <Compras
              consulta={compras}
              puedeRegistrar={puedeCompras}
              onNueva={() => setDialogo({ tipo: 'compra' })}
              onAnular={(compra) => setDialogo({ tipo: 'anular', compra })}
            />
          ) : null}

          {pestana === 'proveedores' ? (
            <Proveedores
              consulta={proveedores}
              puedeEditar={puedeProveedores}
              onEditar={(proveedor) => setDialogo({ tipo: 'proveedor', proveedor })}
              onNuevo={() => setDialogo({ tipo: 'proveedor', proveedor: null })}
            />
          ) : null}
          </div>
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
      {dialogo?.tipo === 'ajuste' ? (
        <DialogoAjuste producto={dialogo.ficha} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'conteo' && fichas.data ? (
        <DialogoConteo productos={fichas.data} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'kardex' ? (
        <DialogoKardex producto={dialogo.ficha} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'compra' && proveedores.data && fichas.data ? (
        <DialogoCompra proveedores={proveedores.data} productos={fichas.data} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'anular' ? (
        <DialogoAnularCompra compra={dialogo.compra} onCerrar={() => setDialogo(null)} />
      ) : null}
      {dialogo?.tipo === 'proveedor' && fichas.data ? (
        <DialogoProveedor proveedor={dialogo.proveedor} productos={fichas.data} onCerrar={() => setDialogo(null)} />
      ) : null}
    </div>
  );
}

function coincide(producto: FichaProducto, busqueda: string, categoriaId: string): boolean {
  if (categoriaId && producto.categoria.id !== categoriaId) return false;
  const q = normalizar(busqueda.trim());
  if (!q) return true;
  return (
    normalizar(producto.nombre).includes(q) ||
    normalizar(producto.codigo).includes(q) ||
    normalizar(producto.codigoBarras ?? '').includes(q)
  );
}

function Vacio({ texto }: { texto: string }) {
  return <p className="py-12 text-center text-sm text-[var(--sec)]">{texto}</p>;
}

function Foto({ url, nombre }: { url: string | null; nombre: string }) {
  if (!url) {
    return <div className="h-[110px] bg-[var(--ele)]" aria-hidden="true" />;
  }
  const src = url.startsWith('/') ? url : url;
  return (
    <div className="relative h-[110px]">
      <Image src={src} alt={nombre} fill sizes="(min-width: 1440px) 15vw, 25vw" className="object-cover" />
    </div>
  );
}

function Tarjeta({
  producto,
  alerta,
  puedeEditar,
  onEditar,
}: {
  producto: FichaProducto;
  alerta: boolean;
  puedeEditar: boolean;
  onEditar: () => void;
}) {
  return (
    <article
      className={[
        'flex h-full flex-col border bg-[var(--bg)]',
        alerta ? 'border-[var(--ocupada)]' : 'border-[var(--lin)]',
      ].join(' ')}
    >
      <Foto url={producto.imagenUrl ?? producto.imagen} nombre={producto.nombre} />
      <div className="flex flex-1 flex-col gap-0.5 p-2">
        <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--txt)]">{producto.nombre}</h2>
        <p className="truncate text-xs text-[var(--sec)]">
          {producto.codigo} · {producto.categoria.nombre}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
          <span className="cifras-md text-sm font-semibold">{formatoBs(producto.precio)}</span>
          {producto.controlaStock ? (
            <span className={alerta ? 'text-xs font-semibold text-[var(--ocupada)]' : 'text-xs text-[var(--sec)]'}>
              {formatoStock(producto.stock)} {producto.unidad.abreviatura}
            </span>
          ) : (
            <span className="text-xs text-[var(--sec)]">Sin stock</span>
          )}
        </div>
        {producto.estado === 'INACTIVO' ? <p className="text-xs text-[var(--sec)]">Inactivo</p> : null}
        {puedeEditar ? (
          <div className="mt-auto pt-1">
            <button
              type="button"
              className="min-h-[40px] px-2 text-xs font-semibold text-[var(--sec)] underline-offset-2 hover:text-[var(--txt)] hover:underline"
              onClick={onEditar}
              aria-label={`Editar ${producto.nombre}`}
            >
              Editar
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function TablaProductos({
  productos,
  alertas,
  puedeEditar,
  onEditar,
}: {
  productos: FichaProducto[];
  alertas: Set<string>;
  puedeEditar: boolean;
  onEditar: (producto: FichaProducto) => void;
}) {
  return (
    <div className="overflow-x-auto border border-[var(--lin)]">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="bg-[var(--ele)] text-[var(--sec)]">
          <tr>
            <th className="px-3 py-3 font-semibold">Código</th>
            <th className="px-3 py-3 font-semibold">Nombre</th>
            <th className="px-3 py-3 font-semibold">Categoría</th>
            <th className="px-3 py-3 font-semibold">Precio</th>
            <th className="px-3 py-3 font-semibold">Stock</th>
            {puedeEditar ? <th className="px-3 py-3 font-semibold">Acción</th> : null}
          </tr>
        </thead>
        <tbody>
          {productos.map((p) => (
            <tr key={p.id} className={alertas.has(p.id) ? 'bg-[var(--sup)]' : undefined}>
              <td className="px-3 py-2">{p.codigo}</td>
              <td className="px-3 py-2 font-semibold">{p.nombre}</td>
              <td className="px-3 py-2">{p.categoria.nombre}</td>
              <td className="px-3 py-2">{formatoBs(p.precio)}</td>
              <td className="px-3 py-2">
                {p.controlaStock ? `${formatoStock(p.stock)} ${p.unidad.abreviatura}` : '—'}
              </td>
              {puedeEditar ? (
                <td className="px-3 py-2">
                  <Boton variante="fantasma" onClick={() => onEditar(p)} aria-label={`Editar ${p.nombre}`}>
                    Editar
                  </Boton>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Inventario({
  productos,
  alertas,
  puedeAjustar,
  onAjuste,
  onKardex,
  error,
}: {
  productos: FichaProducto[];
  alertas: { id: string; nombre: string; stock: number; stockMinimo: number }[];
  puedeAjustar: boolean;
  onAjuste: (producto: FichaProducto) => void;
  onKardex: (producto: FichaProducto) => void;
  error?: string;
}) {
  const ids = new Set(alertas.map((a) => a.id));
  return (
    <div className="flex flex-col gap-4">
      {error ? <p className="text-sm text-[var(--ocupada)]">{error}</p> : null}
      {alertas.length > 0 ? (
        <ul className="flex flex-col gap-2 border border-[var(--ocupada)] p-3">
          {alertas.map((a) => (
            <li key={a.id} className="text-sm">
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
      {productos.length === 0 ? (
        <Vacio texto="No hay productos con control de stock." />
      ) : (
        <div className="overflow-x-auto border border-[var(--lin)]">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-[var(--ele)] text-[var(--sec)]">
              <tr>
                <th className="px-3 py-3 font-semibold">Producto</th>
                <th className="px-3 py-3 font-semibold">Stock</th>
                <th className="px-3 py-3 font-semibold">Mínimo</th>
                <th className="px-3 py-3 font-semibold">Costo</th>
                <th className="px-3 py-3 font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {productos.map((p) => (
                <tr key={p.id} className={ids.has(p.id) ? 'bg-[var(--sup)]' : undefined}>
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
                      <Boton variante="fantasma" onClick={() => onKardex(p)} aria-label={`Kardex de ${p.nombre}`}>
                        Kardex
                      </Boton>
                      {puedeAjustar ? (
                        <Boton variante="secundario" onClick={() => onAjuste(p)} aria-label={`Ajustar stock de ${p.nombre}`}>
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
      )}
    </div>
  );
}

function Compras({
  consulta,
  puedeRegistrar,
  onNueva,
  onAnular,
}: {
  consulta: { data?: CompraDetalle[]; error: Error | null; isPending: boolean; refetch: () => unknown };
  puedeRegistrar: boolean;
  onNueva: () => void;
  onAnular: (compra: CompraDetalle) => void;
}) {
  if (consulta.isPending) return <div className="h-40 bg-[var(--ele)]" aria-busy="true" aria-label="Cargando compras" />;
  if (consulta.error) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" role="alert">
        <p className="text-[var(--sec)]">{consulta.error.message}</p>
        <Boton variante="primario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    );
  }
  const filas = consulta.data ?? [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <ExportarCompras visible={puedeRegistrar} />
        {puedeRegistrar ? (
          <Boton variante="primario" onClick={onNueva}>
            Nueva compra
          </Boton>
        ) : null}
      </div>
      {filas.length === 0 ? (
        <Vacio texto="Todavía no hay compras registradas." />
      ) : (
        <div className="overflow-x-auto border border-[var(--lin)]">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-[var(--ele)] text-[var(--sec)]">
              <tr>
                <th className="px-3 py-3 font-semibold">N.º</th>
                <th className="px-3 py-3 font-semibold">Fecha</th>
                <th className="px-3 py-3 font-semibold">Proveedor</th>
                <th className="px-3 py-3 font-semibold">Total</th>
                <th className="px-3 py-3 font-semibold">Estado</th>
                {puedeRegistrar ? <th className="px-3 py-3 font-semibold">Acción</th> : null}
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
                  {puedeRegistrar ? (
                    <td className="px-3 py-2">
                      {c.estado === 'REGISTRADA' ? (
                        <Boton variante="fantasma" onClick={() => onAnular(c)} aria-label={`Anular compra N.º ${c.numero}`}>
                          Anular
                        </Boton>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Proveedores({
  consulta,
  puedeEditar,
  onEditar,
  onNuevo,
}: {
  consulta: { data?: ProveedorFicha[]; error: Error | null; isPending: boolean; refetch: () => unknown };
  puedeEditar: boolean;
  onEditar: (proveedor: ProveedorFicha) => void;
  onNuevo: () => void;
}) {
  if (consulta.isPending) {
    return <div className="h-40 bg-[var(--ele)]" aria-busy="true" aria-label="Cargando proveedores" />;
  }
  if (consulta.error) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" role="alert">
        <p className="text-[var(--sec)]">{consulta.error.message}</p>
        <Boton variante="primario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    );
  }
  const filas = consulta.data ?? [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <ExportarProveedores visible={puedeEditar} />
        {puedeEditar ? (
          <Boton variante="primario" onClick={onNuevo}>
            Nuevo proveedor
          </Boton>
        ) : null}
      </div>
      {filas.length === 0 ? (
        <Vacio texto="No hay proveedores cargados." />
      ) : (
        <ul className="flex flex-col gap-2">
          {filas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border border-[var(--lin)] p-3">
              <div>
                <p className="font-semibold text-[var(--txt)]">{p.razonSocial}</p>
                <p className="text-sm text-[var(--sec)]">
                  {p.nit ? `NIT ${p.nit}` : 'Sin NIT'}
                  {p.telefono ? ` · ${p.telefono}` : ''}
                  {p.estado === 'INACTIVO' ? ' · inactivo' : ''}
                </p>
              </div>
              {puedeEditar ? (
                <Boton variante="secundario" onClick={() => onEditar(p)} aria-label={`Editar ${p.razonSocial}`}>
                  Editar
                </Boton>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
