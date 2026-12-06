'use client';

import Image from 'next/image';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CLASES_MERMA,
  ETIQUETA_CLASE_MERMA,
  registrarMermaSchema,
  type ClaseMerma,
  type ProductoParaMerma,
} from '@taco/shared';
import { erroresZod, esCompuesto, formatoStock, mensajeDe, normalizar } from '@/components/productos/apoyo';
import { Boton } from '@/components/ui/boton';
import { CLASE_CONTROL_COMPACTO } from '@/components/ui/campo';
import { CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { useInvalidarMermas, useProductosMerma } from '@/hooks/use-mermas';
import { registrarMerma } from '@/services/mermas.service';
import { formatoBs } from '@/utils/formato';
import { ETIQUETA_CORTA_MERMA, ICONO_CLASE_MERMA } from './clases-merma';

const ID_FORMULARIO = 'formulario-merma';

type Props = {
  /** Si se abre desde un producto concreto en Inventario, ya viene seleccionado. */
  productoInicialId?: string;
  onCerrar: () => void;
};

/**
 * Diálogo compacto para registrar una merma fuera de cuenta en un solo toque.
 * Pensado para caber sin scroll a 1366×768 y adaptarse a teléfonos desde 375 px.
 */
export function DialogoMerma({ productoInicialId, onCerrar }: Props) {
  const consulta = useProductosMerma(true);
  const invalidar = useInvalidarMermas();
  const enCurso = useRef(false);

  const [busqueda, setBusqueda] = useState('');
  const [productoId, setProductoId] = useState<string | null>(productoInicialId ?? null);
  const [cantidad, setCantidad] = useState(1);
  const [clase, setClase] = useState<ClaseMerma>('ROTURA');
  const [nota, setNota] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const productos = useMemo(() => consulta.data ?? [], [consulta.data]);

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    if (!q) return productos;
    return productos.filter(
      (p) =>
        normalizar(p.nombre).includes(q) ||
        normalizar(p.codigo).includes(q) ||
        normalizar(p.codigoBarras ?? '').includes(q) ||
        normalizar(p.categoria).includes(q),
    );
  }, [productos, busqueda]);

  const seleccionado = useMemo(
    () => (productoId ? productos.find((p) => p.id === productoId) ?? null : null),
    [productos, productoId],
  );

  const maxCantidad = seleccionado ? Math.max(1, Math.floor(seleccionado.stock)) : 999_999;
  const cantidadEfectiva = seleccionado ? Math.min(Math.max(1, cantidad), maxCantidad) : Math.max(1, cantidad);
  const costoEstimado = seleccionado ? Math.round(seleccionado.costo * cantidadEfectiva * 100) / 100 : 0;

  const elegirProducto = (p: ProductoParaMerma) => {
    setProductoId(p.id);
    setCantidad((actual) => Math.min(Math.max(1, actual), Math.max(1, Math.floor(p.stock))));
    setErrores((prev) => (prev.productoId ? { ...prev, productoId: '' } : prev));
  };

  const cambiarCantidad = (nueva: number) => {
    const limpia = Number.isFinite(nueva) ? Math.trunc(nueva) : 1;
    setCantidad(Math.min(Math.max(1, limpia), maxCantidad));
    setErrores((prev) => (prev.cantidad ? { ...prev, cantidad: '' } : prev));
  };

  const cambiarClase = (c: ClaseMerma) => {
    setClase(c);
    if (c !== 'OTRA' && errores.nota) {
      setErrores((prev) => ({ ...prev, nota: '' }));
    }
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;

    if (!seleccionado) {
      setErrores({ productoId: 'Elige un producto' });
      return;
    }

    const parsed = registrarMermaSchema.safeParse({
      productoId: seleccionado.id,
      cantidad: cantidadEfectiva,
      clase,
      nota: nota.trim() || undefined,
    });
    if (!parsed.success) {
      setErrores(erroresZod(parsed.error.issues));
      return;
    }

    enCurso.current = true;
    setEnviando(true);
    try {
      await registrarMerma(parsed.data);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se registró la merma', mensaje: mensajeDe(err) });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const cerrarSiLibre = () => {
    if (!enCurso.current) onCerrar();
  };

  const sinStockSeleccionado = seleccionado !== null && seleccionado.stock < 1;

  return (
    <Dialogo
      abierto
      amplio
      titulo="Registrar merma"
      mensaje="Salida fuera de cuenta. Descuenta el stock al costo promedio actual."
      onCerrar={cerrarSiLibre}
      acciones={
        <>
          <Boton variante="fantasma" onClick={cerrarSiLibre} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton
            variante="primario"
            type="submit"
            form={ID_FORMULARIO}
            disabled={enviando || !seleccionado || sinStockSeleccionado}
            aria-busy={enviando}
          >
            {enviando ? 'Registrando…' : 'Confirmar merma'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate className="flex flex-col gap-3" onSubmit={(e) => void enviar(e)}>
        {/* Buscador y grilla compacta de productos (los más vendidos primero) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="etiqueta texto-secundario text-xs leading-tight">
              Producto {productos.length > 0 ? '· más vendidos primero' : ''}
            </span>
            {seleccionado ? (
              <span className="text-xs font-semibold text-[var(--txt)]">
                {seleccionado.nombre} ({formatoStock(seleccionado.stock)} {seleccionado.unidadAbreviatura})
              </span>
            ) : null}
          </div>

          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--sec)]">
              <Icono nombre="buscar" tamano={16} />
            </span>
            <input
              type="search"
              aria-label="Buscar producto para merma"
              placeholder="Buscar por nombre, código o categoría…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              autoComplete="off"
              className={`${CLASE_CONTROL_COMPACTO} !pl-8`}
            />
          </div>

          {consulta.error ? (
            <p className="text-xs text-[var(--ocupada)]" role="alert">
              {mensajeDe(consulta.error)}
            </p>
          ) : consulta.isPending ? (
            <div className="h-[8.5rem] rounded-md border border-[var(--lin)] bg-[var(--ele)]" aria-busy="true" />
          ) : filtrados.length === 0 ? (
            <p className="rounded-md border border-[var(--lin)] bg-[var(--bg)] px-3 py-4 text-center text-xs text-[var(--sec)]">
              No se encontraron productos con control de stock.
            </p>
          ) : (
            <div
              className="grid max-h-[10rem] grid-cols-1 gap-1.5 overflow-y-auto overscroll-contain rounded-md border border-[var(--lin)] bg-[var(--bg)] p-1.5 sm:grid-cols-2"
              role="listbox"
              aria-label="Productos disponibles"
            >
              {filtrados.map((p) => {
                const activo = p.id === seleccionado?.id;
                const agotado = p.stock < 1;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={activo}
                    disabled={agotado}
                    onClick={() => elegirProducto(p)}
                    className={[
                      'flex min-h-[48px] items-center gap-2 rounded-sm border px-2 py-1.5 text-left transition-colors',
                      activo
                        ? 'border-[var(--txt)] bg-[var(--ele)]'
                        : 'border-[var(--lin)] bg-[var(--sup)] hover:border-[var(--linf)]',
                      agotado ? 'cursor-not-allowed opacity-50' : '',
                    ].join(' ')}
                  >
                    <MiniFotoMerma src={p.imagenUrl} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-[var(--txt)]">{p.nombre}</span>
                      <span className="block truncate text-xs text-[var(--sec)]">
                        {agotado
                          ? 'Sin stock'
                          : `${formatoStock(p.stock)} ${p.unidadAbreviatura} · ${formatoBs(p.costo)}`}
                        {esCompuesto(p.tipo) ? ' · combo' : ''}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {errores.productoId ? (
            <p className="text-xs text-[var(--ocupada)]" role="alert">
              {errores.productoId}
            </p>
          ) : null}
        </div>

        {/* Clase de merma: selección única con ícono */}
        <fieldset className="flex flex-col gap-1.5">
          <legend className="etiqueta texto-secundario text-xs leading-tight">Motivo</legend>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5" role="radiogroup" aria-label="Clase de merma">
            {CLASES_MERMA.map((c) => {
              const activa = clase === c;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={activa}
                  aria-label={ETIQUETA_CLASE_MERMA[c]}
                  onClick={() => cambiarClase(c)}
                  className={[
                    'flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border px-2 py-1.5 text-xs font-semibold transition-colors',
                    activa
                      ? 'border-[var(--txt)] bg-[var(--txt)] text-[var(--bg)]'
                      : 'border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)] hover:bg-[var(--ele)]',
                  ].join(' ')}
                >
                  <Icono nombre={ICONO_CLASE_MERMA[c]} tamano={16} />
                  <span className="truncate">{ETIQUETA_CORTA_MERMA[c]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Cantidad con − / + y Nota en una fila compacta */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-start">
          <div className="flex flex-col gap-0.5 sm:col-span-5">
            <span className="etiqueta texto-secundario text-xs leading-tight">Cantidad</span>
            <div className="flex items-stretch overflow-hidden rounded-sm">
              <button
                type="button"
                aria-label="Disminuir cantidad"
                disabled={cantidadEfectiva <= 1}
                onClick={() => cambiarCantidad(cantidadEfectiva - 1)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)] hover:bg-[var(--ele)] disabled:opacity-40"
              >
                <Icono nombre="menos" tamano={16} />
              </button>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Cantidad de merma"
                value={String(cantidadEfectiva)}
                onChange={(e) => {
                  const digitos = e.target.value.replace(/\D/g, '');
                  cambiarCantidad(digitos ? Number(digitos) : 1);
                }}
                className="cifras-md min-h-[44px] w-full min-w-[3.5rem] border-y border-[var(--linf)] bg-[var(--bg)] px-2 text-center text-[var(--txt)]"
              />
              <button
                type="button"
                aria-label="Aumentar cantidad"
                disabled={seleccionado !== null && cantidadEfectiva >= maxCantidad}
                onClick={() => cambiarCantidad(cantidadEfectiva + 1)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)] hover:bg-[var(--ele)] disabled:opacity-40"
              >
                <Icono nombre="mas" tamano={16} />
              </button>
            </div>
            {errores.cantidad ? (
              <p className="text-xs text-[var(--ocupada)]" role="alert">
                {errores.cantidad}
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-7">
            <CampoTexto
              etiqueta={clase === 'OTRA' ? 'Nota (obligatoria)' : 'Nota (opcional)'}
              valor={nota}
              onCambio={(v) => {
                setNota(v);
                if (errores.nota) setErrores((prev) => ({ ...prev, nota: '' }));
              }}
              variante="textoLibre"
              maxLength={180}
              mensajeError={errores.nota}
            />
          </div>
        </div>

        {/* Resumen de impacto antes de confirmar */}
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--ocupada)] bg-[var(--ele)] px-3 py-2 text-xs">
          {seleccionado ? (
            <>
              <span className="text-[var(--txt)]">
                {esCompuesto(seleccionado.tipo)
                  ? 'Se descontará del stock (componentes)'
                  : 'Se descontará del stock'}
                {' · '}
                <b className="cifras-sm">costo {formatoBs(costoEstimado)}</b>
              </span>
              <span className="text-[var(--sec)]">
                {ETIQUETA_CLASE_MERMA[clase]} · {cantidadEfectiva} {seleccionado.unidadAbreviatura}
              </span>
            </>
          ) : (
            <span className="text-[var(--sec)]">Elige un producto para ver el costo a descontar del stock.</span>
          )}
        </p>
      </form>
    </Dialogo>
  );
}

function MiniFotoMerma({ src }: { src: string | null }) {
  return (
    <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-sm bg-[var(--ele)]">
      {src ? (
        <Image src={src} alt="" fill sizes="36px" className="object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center">
          <Icono nombre="productos" tamano={15} className="text-[var(--sec)]" />
        </span>
      )}
    </span>
  );
}
