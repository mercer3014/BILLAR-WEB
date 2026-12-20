'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import type { ProductoCatalogo } from '@taco/shared';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { Icono } from '@/components/ui/icono';
import { formatoBs } from '@/utils/formato';
import { CATEGORIAS_CATALOGO, filtrarCatalogo, type FiltroCatalogo } from '@/utils/catalogo-categorias';

type Props = {
  productos: ProductoCatalogo[];
  cantidades: ReadonlyMap<string, number>;
  enviando: boolean;
  onAgregar: (producto: ProductoCatalogo) => void;
  buscarRef?: RefObject<HTMLInputElement | null>;
  onEnterBuscar?: (primero: ProductoCatalogo | undefined) => void;
  /** Texto de búsqueda controlado desde fuera (p. ej. en la fila de pestañas de Ventas): oculta el buscador propio */
  busquedaExterna?: string;
  /** Con búsqueda externa: recibe el primer producto visible para agregarlo con Enter */
  primeroVisibleRef?: RefObject<ProductoCatalogo | undefined>;
};

const IMAGEN_FALLBACK = '/demo/productos/papas-fritas.webp';

export function CatalogoMesa({
  productos,
  cantidades,
  onAgregar,
  buscarRef,
  onEnterBuscar,
  busquedaExterna,
  primeroVisibleRef,
}: Props) {
  const [buscarPropio, setBuscar] = useState('');
  const externa = busquedaExterna !== undefined;
  const buscar = externa ? busquedaExterna : buscarPropio;
  const [filtro, setFiltro] = useState<FiltroCatalogo>('mas_vendidos');
  const [soloCombos, setSoloCombos] = useState(false);

  const filtroActivo = soloCombos ? 'combos' : filtro;
  const visibles = useMemo(() => filtrarCatalogo(productos, buscar, filtroActivo), [productos, buscar, filtroActivo]);

  useEffect(() => {
    if (primeroVisibleRef) primeroVisibleRef.current = visibles[0];
  }, [primeroVisibleRef, visibles]);

  return (
    <section
      className={`flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4 ${externa ? 'pt-2 sm:pt-3' : ''}`}
    >
      {externa ? null : (
        <div className="flex min-h-[var(--control-h)] items-center gap-2 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-3">
          <Icono nombre="buscar" tamano={18} className="text-[var(--sec)]" />
          <input
            ref={buscarRef}
            type="search"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onEnterBuscar?.(visibles[0]);
              }
            }}
            placeholder="Buscar"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            aria-label="Buscar producto"
          />
        </div>
      )}

      <FilaDesplazable etiqueta="Categorías de productos">
        <div className="flex items-center gap-2 pr-1">
          <button
            type="button"
            aria-pressed={soloCombos}
            className={[
              'btn-chip-catalogo min-h-[var(--control-h)] rounded-sm border px-3 text-sm font-semibold',
              soloCombos ? 'border-[var(--txt)] bg-[var(--ele)]' : 'border-[var(--linf)]',
            ].join(' ')}
            onClick={() => setSoloCombos((v) => !v)}
          >
            Combos
          </button>
          {CATEGORIAS_CATALOGO.map((c) => {
            const activo = !soloCombos && filtro === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={activo}
                className={[
                  'btn-chip-catalogo flex min-h-[60px] w-[66px] whitespace-normal flex-col items-center justify-center gap-1 rounded-sm border px-1 text-center text-xs font-semibold leading-tight',
                  activo ? 'border-2 border-[var(--txt)] bg-[var(--ele)]' : 'border-[var(--lin)] text-[var(--sec)]',
                ].join(' ')}
                onClick={() => {
                  setSoloCombos(false);
                  setFiltro(c.id);
                }}
              >
                <Icono nombre={c.icono} tamano={20} />
                <span className="leading-tight">{c.etiqueta}</span>
              </button>
            );
          })}
        </div>
      </FilaDesplazable>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {visibles.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--sec)]">Ningún producto coincide.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visibles.map((p) => (
              <TarjetaProducto
                key={p.id}
                producto={p}
                enCuenta={cantidades.get(p.id) ?? 0}
                onAgregar={() => onAgregar(p)}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function TarjetaProducto({
  producto,
  enCuenta,
  onAgregar,
}: {
  producto: ProductoCatalogo;
  enCuenta: number;
  onAgregar: () => void;
}) {
  const agotado = producto.stock !== null && producto.stock < 1;
  const stockBajo = producto.stock !== null && producto.stock > 0 && producto.stock <= 5;
  const src = producto.imagenUrl ?? producto.imagen ?? IMAGEN_FALLBACK;
  const [insigniaLocal, setInsigniaLocal] = useState(enCuenta);
  const [pop, setPop] = useState(false);
  const [destello, setDestello] = useState(false);

  // Ajuste durante el render (patrón de React): cuando el servidor confirma otra cantidad,
  // la insignia vuelve a la real (también si bajó porque se quitó un ítem)
  const [cuentaPrevia, setCuentaPrevia] = useState(enCuenta);
  if (enCuenta !== cuentaPrevia) {
    setCuentaPrevia(enCuenta);
    setInsigniaLocal(enCuenta);
  }

  const dispararFeedback = useCallback(() => {
    setPop(true);
    setDestello(true);
    window.setTimeout(() => setPop(false), 220);
    window.setTimeout(() => setDestello(false), 360);
  }, []);

  // `click` llega una sola vez por toque real (y con Enter/Espacio): dos toques rápidos = 2 unidades
  const agregar = () => {
    if (agotado) return;
    setInsigniaLocal((n) => n + 1);
    dispararFeedback();
    onAgregar();
  };

  const etiqueta = `Agregar ${producto.nombre}, ${formatoBs(producto.precio)}`;

  return (
    <li className="list-none">
      <div
        className={[
          'tarjeta-catalogo group relative flex flex-col overflow-hidden rounded-md border bg-[var(--sup)]',
          enCuenta > 0 || insigniaLocal > 0 ? 'border-2 border-[var(--pano)]' : 'border-[var(--lin)]',
          destello ? 'tarjeta-catalogo-destello' : '',
        ].join(' ')}
      >
        {(insigniaLocal > 0 || enCuenta > 0) && (
          <span
            className={[
              'absolute left-1.5 top-1.5 z-[2] min-w-6 rounded-xs bg-[var(--pano)] px-1.5 text-center text-xs font-bold text-black',
              pop ? 'insignia-pop' : '',
            ].join(' ')}
          >
            {Math.max(insigniaLocal, enCuenta)}
          </span>
        )}
        <button
          type="button"
          disabled={agotado}
          aria-label={etiqueta}
          className="flex min-h-[var(--control-h)] flex-1 touch-manipulation flex-col text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)] disabled:cursor-not-allowed disabled:opacity-60"
          onClick={agregar}
        >
          <div className="tarjeta-catalogo-foto relative h-[92px] overflow-hidden bg-[var(--ele)]">
            <Image src={src} alt="" fill sizes="(max-width:640px) 50vw, 25vw" className="object-cover" />
          </div>
          <div className="flex flex-col gap-0.5 px-2.5 py-2">
            <p className="truncate text-sm font-semibold">{producto.nombre}</p>
            <p className={`truncate text-xs ${stockBajo ? 'text-[var(--ocupada)]' : 'text-[var(--sec)]'}`}>
              {producto.stock === null
                ? producto.categoria.nombre
                : agotado
                  ? 'Sin stock'
                  : stockBajo
                    ? `Quedan ${producto.stock}`
                    : producto.categoria.nombre}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="cifras-sm">{formatoBs(producto.precio)}</span>
            </div>
          </div>
        </button>
        <button
          type="button"
          className={[
            'absolute bottom-2 right-2 z-[2] flex min-h-[var(--control-h)] min-w-[var(--control-h)] items-center justify-center bg-[var(--txt)] text-[var(--bg)]',
            'transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] motion-reduce:active:scale-100',
            'disabled:cursor-not-allowed disabled:opacity-50',
          ].join(' ')}
          disabled={agotado}
          // La tarjeta entera ya es el botón accesible: el + es solo un atajo visual, sin duplicar foco
          tabIndex={-1}
          aria-hidden
          onClick={agregar}
        >
          <Icono nombre="mas" tamano={16} className="text-[var(--bg)]" />
        </button>
      </div>
    </li>
  );
}
