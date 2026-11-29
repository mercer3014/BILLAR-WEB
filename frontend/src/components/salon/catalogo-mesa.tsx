'use client';

import Image from 'next/image';
import { useCallback, useMemo, useRef, useState, type PointerEvent as PointerEventReact } from 'react';
import type { ProductoCatalogo } from '@taco/shared';
import { Icono } from '@/components/ui/icono';
import { formatoBs } from '@/utils/formato';
import {
  CATEGORIAS_CATALOGO,
  filtrarCatalogo,
  type FiltroCatalogo,
} from '@/utils/catalogo-categorias';

type Props = {
  productos: ProductoCatalogo[];
  cantidades: ReadonlyMap<string, number>;
  enviando: boolean;
  onAgregar: (producto: ProductoCatalogo) => void;
};

const IMAGEN_FALLBACK = '/demo/productos/papas-fritas.webp';
const DEBOUNCE_MS = 250;

export function CatalogoMesa({ productos, cantidades, onAgregar }: Props) {
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState<FiltroCatalogo>('mas_vendidos');
  const [soloCombos, setSoloCombos] = useState(false);

  const filtroActivo = soloCombos ? 'combos' : filtro;
  const visibles = useMemo(
    () => filtrarCatalogo(productos, buscar, filtroActivo),
    [productos, buscar, filtroActivo],
  );

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-4 lg:p-[18px_20px]">
      <div className="flex min-h-11 items-center gap-2 border border-[var(--linf)] bg-[var(--bg)] px-3">
        <Icono nombre="buscar" tamano={18} className="text-[var(--sec)]" />
        <input
          type="search"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          aria-label="Buscar producto"
        />
        <kbd className="cifras-sm hidden border border-[var(--linf)] px-1.5 py-0 text-[var(--sec)] sm:inline">F2</kbd>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={[
            'btn-chip-catalogo min-h-11 border px-3 text-sm font-semibold',
            soloCombos ? 'border-[var(--txt)] bg-[var(--ele)]' : 'border-[var(--linf)]',
          ].join(' ')}
          onClick={() => setSoloCombos((v) => !v)}
        >
          Combos
        </button>
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          {CATEGORIAS_CATALOGO.map((c) => {
            const activo = !soloCombos && filtro === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className={[
                  'btn-chip-catalogo flex min-h-[60px] w-[66px] flex-col items-center justify-center gap-1 border px-1 text-center text-xs font-semibold leading-tight',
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
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {visibles.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--sec)]">Ningún producto coincide.</p>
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
  const ultimoToque = useRef<{ id: number; en: number } | null>(null);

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

  const agregar = (ev: PointerEventReact | { key: string }) => {
    if (agotado) return;
    if ('pointerId' in ev && typeof ev.pointerId === 'number') {
      const ahora = Date.now();
      const prev = ultimoToque.current;
      if (prev && prev.id === ev.pointerId && ahora - prev.en < DEBOUNCE_MS) return;
      ultimoToque.current = { id: ev.pointerId, en: ahora };
    }
    setInsigniaLocal((n) => n + 1);
    dispararFeedback();
    onAgregar();
  };

  const etiqueta = `Agregar ${producto.nombre}, ${formatoBs(producto.precio)}`;

  return (
    <li className="list-none">
      <div
        className={[
          'tarjeta-catalogo group relative flex flex-col overflow-hidden border bg-[var(--sup)]',
          enCuenta > 0 || insigniaLocal > 0 ? 'border-2 border-[var(--pano)]' : 'border-[var(--lin)]',
          destello ? 'tarjeta-catalogo-destello' : '',
        ].join(' ')}
      >
        {(insigniaLocal > 0 || enCuenta > 0) && (
          <span
            className={[
              'absolute left-1.5 top-1.5 z-[2] min-w-6 bg-[var(--pano)] px-1.5 text-center text-xs font-bold text-black',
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
          className="flex min-h-[44px] flex-1 flex-col text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)] disabled:cursor-not-allowed disabled:opacity-60"
          onPointerUp={(e) => {
            if (e.button !== 0) return;
            agregar(e);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              agregar(e);
            }
          }}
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
            'absolute bottom-2 right-2 z-[2] flex h-9 w-9 items-center justify-center bg-[var(--txt)] text-[var(--bg)]',
            'transition-opacity duration-150 hover:opacity-90 active:scale-[0.97] motion-reduce:active:scale-100',
            'disabled:cursor-not-allowed disabled:opacity-50',
          ].join(' ')}
          disabled={agotado}
          aria-label={etiqueta}
          onPointerUp={(e) => {
            e.stopPropagation();
            if (e.button !== 0) return;
            agregar(e);
          }}
        >
          <Icono nombre="mas" tamano={16} className="text-[var(--bg)]" />
        </button>
      </div>
    </li>
  );
}