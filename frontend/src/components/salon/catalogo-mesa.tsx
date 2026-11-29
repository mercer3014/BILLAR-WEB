'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';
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

export function CatalogoMesa({ productos, cantidades, enviando, onAgregar }: Props) {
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
            'min-h-11 border px-3 text-sm font-semibold',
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
                  'flex min-h-[60px] w-[66px] flex-col items-center justify-center gap-1 border px-1 text-center text-xs font-semibold leading-tight',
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
                disabled={enviando}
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
  disabled,
  onAgregar,
}: {
  producto: ProductoCatalogo;
  enCuenta: number;
  disabled: boolean;
  onAgregar: () => void;
}) {
  const agotado = producto.stock !== null && producto.stock < 1;
  const stockBajo = producto.stock !== null && producto.stock > 0 && producto.stock <= 5;
  const src = producto.imagenUrl ?? producto.imagen ?? IMAGEN_FALLBACK;

  return (
    <li
      className={[
        'relative flex flex-col overflow-hidden border bg-[var(--sup)]',
        enCuenta > 0 ? 'border-2 border-[var(--pano)]' : 'border-[var(--lin)]',
      ].join(' ')}
    >
      {enCuenta > 0 ? (
        <span className="absolute left-1.5 top-1.5 z-[1] min-w-6 bg-[var(--pano)] px-1.5 text-center text-xs font-bold text-black">
          {enCuenta}
        </span>
      ) : null}
      <div className="relative h-[92px] bg-[var(--ele)]">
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
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center bg-[var(--txt)] text-[var(--bg)] disabled:opacity-50"
            disabled={disabled || agotado}
            aria-label={`Agregar ${producto.nombre}`}
            onClick={onAgregar}
          >
            <Icono nombre="mas" tamano={16} className="text-[var(--bg)]" />
          </button>
        </div>
      </div>
    </li>
  );
}