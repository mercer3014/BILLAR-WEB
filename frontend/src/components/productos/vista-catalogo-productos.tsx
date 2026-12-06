'use client';

import Image from 'next/image';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import type { FichaProducto } from '@taco/shared';
import { BotonIcono } from '@/components/ui/boton-icono';
import { Icono } from '@/components/ui/icono';
import { Tooltip } from '@/components/ui/tooltip';
import { confirmar, avisar } from '@/components/ui/dialogo';
import { eliminarProducto } from '@/services/inventario.service';
import { ETIQUETA_TIPO, formatoStock } from '@/components/productos/apoyo';
import { formatoBs } from '@/utils/formato';

const CLAVE_VISTA = 'taco.productos.vista';

type Vista = 'grilla' | 'lista';
type Columna = 'codigo' | 'nombre' | 'categoria' | 'tipo' | 'precio' | 'costo' | 'margen' | 'stock' | 'estado';
type Orden = { col: Columna; asc: boolean };

type Props = {
  productos: FichaProducto[];
  alertas: Set<string>;
  vista: Vista;
  puedeEditar: boolean;
  onEditar: (producto: FichaProducto) => void;
  onEliminado: () => void;
};

export function VistaCatalogoProductos({ productos, alertas, vista, puedeEditar, onEditar, onEliminado }: Props) {
  const [orden, setOrden] = useState<Orden>({ col: 'nombre', asc: true });

  const ordenados = useMemo(() => ordenar(productos, orden), [productos, orden]);

  const alternarOrden = (col: Columna) => {
    setOrden((prev) => (prev.col === col ? { col, asc: !prev.asc } : { col, asc: true }));
  };

  const eliminar = useCallback(
    async (producto: FichaProducto) => {
      const seguro = await confirmar({
        titulo: `¿Eliminar ${producto.nombre}?`,
        mensaje:
          'Ya no aparecerá para vender; su historial de ventas se conserva.',
        confirmarTexto: 'Eliminar',
      });
      if (!seguro) return;
      try {
        await eliminarProducto(producto.id, producto.version);
        onEliminado();
      } catch (err) {
        await avisar({
          titulo: 'No se eliminó',
          mensaje: err instanceof Error ? err.message : 'El servidor rechazó la operación.',
        });
      }
    },
    [onEliminado],
  );

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {vista === 'grilla' ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
          {ordenados.map((p) => (
            <li key={p.id}>
              <TarjetaProductoAdmin
                producto={p}
                alerta={alertas.has(p.id)}
                puedeEditar={puedeEditar}
                onEditar={() => onEditar(p)}
                onEliminar={() => void eliminar(p)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <TablaProductos
          productos={ordenados}
          alertas={alertas}
          orden={orden}
          puedeEditar={puedeEditar}
          onAlternarOrden={alternarOrden}
          onEditar={onEditar}
          onEliminar={(p) => void eliminar(p)}
        />
      )}
    </div>
  );
}

export function InterruptorVistaCatalogo({
  vista,
  onCambiar,
}: {
  vista: Vista;
  onCambiar: (v: Vista) => void;
}) {
  return (
    <div className="flex gap-1" role="group" aria-label="Vista del catálogo">
      <Tooltip texto="Vista en grilla">
        <button
          type="button"
          aria-pressed={vista === 'grilla'}
          aria-label="Vista en grilla"
          className={[
            'inline-flex min-h-[var(--control-h)] min-w-[var(--control-h)] items-center justify-center rounded-sm border',
            'transition-colors duration-150 hover:bg-[var(--ele)] active:scale-[0.97] motion-reduce:active:scale-100',
            vista === 'grilla' ? 'border-[var(--txt)] bg-[var(--ele)]' : 'border-[var(--linf)]',
          ].join(' ')}
          onClick={() => onCambiar('grilla')}
        >
          <Icono nombre="grilla" tamano={20} />
        </button>
      </Tooltip>
      <Tooltip texto="Vista en lista">
        <button
          type="button"
          aria-pressed={vista === 'lista'}
          aria-label="Vista en lista"
          className={[
            'inline-flex min-h-[var(--control-h)] min-w-[var(--control-h)] items-center justify-center rounded-sm border',
            'transition-colors duration-150 hover:bg-[var(--ele)] active:scale-[0.97] motion-reduce:active:scale-100',
            vista === 'lista' ? 'border-[var(--txt)] bg-[var(--ele)]' : 'border-[var(--linf)]',
          ].join(' ')}
          onClick={() => onCambiar('lista')}
        >
          <Icono nombre="lista" tamano={20} />
        </button>
      </Tooltip>
    </div>
  );
}

const oyentesVista = new Set<() => void>();

function leerVista(): Vista {
  try {
    return localStorage.getItem(CLAVE_VISTA) === 'lista' ? 'lista' : 'grilla';
  } catch {
    return 'grilla';
  }
}

function suscribirVista(oyente: () => void): () => void {
  oyentesVista.add(oyente);
  return () => oyentesVista.delete(oyente);
}

/** Vista recordada en localStorage; en el servidor siempre «grilla» (sin desajuste de hidratación). */
export function useVistaCatalogo(): [Vista, (v: Vista) => void] {
  const vista = useSyncExternalStore(suscribirVista, leerVista, () => 'grilla' as Vista);
  const cambiar = (v: Vista) => {
    try {
      localStorage.setItem(CLAVE_VISTA, v);
    } catch {
      /* sin almacenamiento */
    }
    oyentesVista.forEach((o) => o());
  };
  return [vista, cambiar];
}

export type { Vista as VistaCatalogo };

function margenPct(p: FichaProducto): number | null {
  if (p.precio <= 0) return null;
  return Math.round(((p.precio - p.costo) / p.precio) * 1000) / 10;
}

function ordenar(productos: FichaProducto[], orden: Orden): FichaProducto[] {
  const dir = orden.asc ? 1 : -1;
  const copia = [...productos];
  copia.sort((a, b) => {
    const cmp = (x: string | number, y: string | number) => (x < y ? -1 : x > y ? 1 : 0) * dir;
    switch (orden.col) {
      case 'codigo':
        return cmp(a.codigo, b.codigo);
      case 'nombre':
        return cmp(a.nombre.toLowerCase(), b.nombre.toLowerCase());
      case 'categoria':
        return cmp(a.categoria.nombre, b.categoria.nombre);
      case 'tipo':
        return cmp(a.tipo, b.tipo);
      case 'precio':
        return cmp(a.precio, b.precio);
      case 'costo':
        return cmp(a.costo, b.costo);
      case 'margen': {
        const ma = margenPct(a) ?? -999;
        const mb = margenPct(b) ?? -999;
        return cmp(ma, mb);
      }
      case 'stock':
        return cmp(a.controlaStock ? a.stock : -1, b.controlaStock ? b.stock : -1);
      case 'estado':
        return cmp(a.estado, b.estado);
      default:
        return 0;
    }
  });
  return copia;
}

function TarjetaProductoAdmin({
  producto,
  alerta,
  puedeEditar,
  onEditar,
  onEliminar,
}: {
  producto: FichaProducto;
  alerta: boolean;
  puedeEditar: boolean;
  onEditar: () => void;
  onEliminar: () => void;
}) {
  const src = producto.imagenUrl ?? producto.imagen;
  return (
    <article
      className={[
        'tarjeta-catalogo group relative flex h-full flex-col overflow-hidden rounded-md border bg-[var(--bg)]',
        alerta ? 'border-[var(--ocupada)]' : 'border-[var(--lin)]',
      ].join(' ')}
    >
      <button
        type="button"
        className="flex min-h-[var(--control-h)] flex-1 flex-col rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)]"
        onClick={onEditar}
        aria-label={`Editar ${producto.nombre}`}
      >
        <div className="tarjeta-catalogo-foto relative aspect-[4/3] w-full overflow-hidden bg-[var(--ele)]">
          {src ? (
            <Image src={src} alt="" fill sizes="20vw" className="object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center text-[var(--sec)]">
              <Icono nombre="productos" tamano={28} />
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-0.5 p-2">
          <h2 className="line-clamp-2 text-sm font-semibold leading-snug">{producto.nombre}</h2>
          <p className="truncate text-xs text-[var(--sec)]">
            {producto.codigo} · {producto.categoria.nombre}
          </p>
          <div className="mt-1 flex min-w-0 flex-wrap items-baseline justify-between gap-1">
            <span className="cifras-md min-w-0 break-words text-sm font-semibold">{formatoBs(producto.precio)}</span>
            <StockEtiqueta producto={producto} alerta={alerta} />
          </div>
          {producto.estado === 'INACTIVO' ? <p className="text-xs text-[var(--sec)]">Inactivo</p> : null}
        </div>
      </button>
      {puedeEditar ? (
        <div
          className={[
            'absolute right-1 top-1 z-[2] flex gap-0.5',
            'opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100',
          ].join(' ')}
        >
          <BotonIcono icono="lapiz" etiqueta={`Editar ${producto.nombre}`} onClick={onEditar} className="bg-[var(--sup)]" />
          <BotonIcono
            icono="basurero"
            etiqueta={`Eliminar ${producto.nombre}`}
            peligro
            onClick={(e) => {
              e.stopPropagation();
              onEliminar();
            }}
            className="bg-[var(--sup)]"
          />
        </div>
      ) : null}
    </article>
  );
}

function StockEtiqueta({ producto, alerta }: { producto: FichaProducto; alerta: boolean }) {
  if (!producto.controlaStock) return <span className="text-xs text-[var(--sec)]">—</span>;
  return (
    <span className={alerta ? 'text-xs font-semibold text-[var(--ocupada)]' : 'text-xs text-[var(--sec)]'}>
      {formatoStock(producto.stock)} {producto.unidad.abreviatura}
    </span>
  );
}

function TablaProductos({
  productos,
  alertas,
  orden,
  puedeEditar,
  onAlternarOrden,
  onEditar,
  onEliminar,
}: {
  productos: FichaProducto[];
  alertas: Set<string>;
  orden: Orden;
  puedeEditar: boolean;
  onAlternarOrden: (c: Columna) => void;
  onEditar: (p: FichaProducto) => void;
  onEliminar: (p: FichaProducto) => void;
}) {
  const th = (col: Columna, etiqueta: string, className?: string) => (
    <th
      className={['px-2 py-2 font-semibold', className].filter(Boolean).join(' ')}
      scope="col"
      aria-sort={orden.col === col ? (orden.asc ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        className="flex min-h-[var(--control-h)] w-full items-center gap-1 text-left hover:text-[var(--txt)]"
        onClick={() => onAlternarOrden(col)}
      >
        {etiqueta}
        {orden.col === col ? <span aria-hidden>{orden.asc ? ' ↑' : ' ↓'}</span> : null}
      </button>
    </th>
  );

  return (
    <>
      <div className="hidden max-h-[min(70dvh,640px)] overflow-auto rounded-md border border-[var(--lin)] md:block">
        <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
          <thead className="sticky top-0 z-[1] bg-[var(--ele)] text-[var(--sec)]">
            <tr className="h-12">
              <th className="w-12 px-2 py-2 font-semibold" scope="col">
                Foto
              </th>
              {th('codigo', 'Código')}
              {th('nombre', 'Nombre')}
              {th('categoria', 'Categoría')}
              {th('tipo', 'Tipo')}
              {th('precio', 'Precio')}
              {th('costo', 'Costo')}
              {th('margen', 'Margen %')}
              {th('stock', 'Stock')}
              {th('estado', 'Estado')}
              {puedeEditar ? (
                <th className="w-28 px-2 py-2 font-semibold" scope="col">
                  Acciones
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {productos.map((p) => (
              <tr
                key={p.id}
                className={[
                  'h-12 cursor-pointer border-t border-[var(--lin)] hover:bg-[var(--ele)]/45',
                  alertas.has(p.id) ? 'bg-[var(--sup)]' : '',
                ].join(' ')}
                onClick={() => onEditar(p)}
              >
                <td className="px-2 py-1">
                  <MiniFoto producto={p} />
                </td>
                <td className="px-2 py-1">{p.codigo}</td>
                <td className="px-2 py-1">
                  <span className="font-semibold">{p.nombre}</span>
                  {p.codigoBarras ? (
                    <span className="block text-xs text-[var(--sec)]">{p.codigoBarras}</span>
                  ) : null}
                </td>
                <td className="px-2 py-1">{p.categoria.nombre}</td>
                <td className="px-2 py-1">{etiquetaTipo(p.tipo)}</td>
                <td className="cifras-sm px-2 py-1">{formatoBs(p.precio)}</td>
                <td className="cifras-sm px-2 py-1">{formatoBs(p.costo)}</td>
                <td className="px-2 py-1">
                  {margenPct(p) != null ? `${margenPct(p)} %` : '—'}
                </td>
                <td className="px-2 py-1">
                  <StockEtiqueta producto={p} alerta={alertas.has(p.id)} />
                </td>
                <td className="px-2 py-1">{p.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}</td>
                {puedeEditar ? (
                  <td className="px-1 py-1" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-0.5">
                      <BotonIcono icono="lapiz" etiqueta={`Editar ${p.nombre}`} onClick={() => onEditar(p)} />
                      <BotonIcono icono="basurero" etiqueta={`Eliminar ${p.nombre}`} peligro onClick={() => onEliminar(p)} />
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {productos.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="flex min-h-[56px] w-full items-center gap-2.5 rounded-md border border-[var(--lin)] bg-[var(--sup)] p-2 text-left hover:bg-[var(--ele)]/50"
              onClick={() => onEditar(p)}
            >
              <MiniFoto producto={p} />
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.nombre}</span>
                <span className="cifras-sm text-[var(--sec)]">{formatoBs(p.precio)}</span>
              </div>
              <StockEtiqueta producto={p} alerta={alertas.has(p.id)} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function MiniFoto({ producto }: { producto: FichaProducto }) {
  const src = producto.imagenUrl ?? producto.imagen;
  return (
    <div className="relative aspect-square h-11 w-11 shrink-0 overflow-hidden rounded-sm bg-[var(--ele)]">
      {src ? (
        <Image src={src} alt="" fill sizes="40px" className="object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center">
          <Icono nombre="productos" tamano={16} className="text-[var(--sec)]" />
        </span>
      )}
    </div>
  );
}

function etiquetaTipo(tipo: FichaProducto['tipo']): string {
  return ETIQUETA_TIPO[tipo] ?? tipo;
}