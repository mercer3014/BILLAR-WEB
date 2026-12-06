'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { MAX_CANTIDAD_ITEM, type DetalleCuenta, type ItemCuentaDetalle, type ProductoCatalogo } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { CLAVE_CUENTA, useCuenta, useInvalidarOperacion, useProductos } from '@/hooks/use-cuenta';
import { agregarItem, anularItem } from '@/services/cuentas.service';
import { formatoBs } from '@/utils/formato';

type Props = {
  cuentaId: string;
  nombreMesa: string;
  /** Permiso `cuentas.anular_item` */
  puedeAnular: boolean;
  onCerrar: () => void;
  alDevolverFoco: () => void;
};

/** Sin mayúsculas ni tildes: «pacena» encuentra «Paceña». */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Agregar consumo a una cuenta y ver (o anular) lo ya cargado. */
export function DialogoConsumo({ cuentaId, nombreMesa, puedeAnular, onCerrar, alDevolverFoco }: Props) {
  const queryClient = useQueryClient();
  const invalidar = useInvalidarOperacion();
  const cuenta = useCuenta(cuentaId);
  const productos = useProductos();
  const [buscar, setBuscar] = useState('');
  const [seleccionId, setSeleccionId] = useState<string | null>(null);
  const [cantidad, setCantidad] = useState(1);
  const [anulando, setAnulando] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const abierta = cuenta.data?.estado === 'ABIERTA';
  const filtro = normalizar(buscar.trim());
  const visibles = (productos.data ?? []).filter(
    (p) => !filtro || normalizar(`${p.nombre} ${p.codigo} ${p.categoria.nombre}`).includes(filtro),
  );
  const seleccionado = productos.data?.find((p) => p.id === seleccionId) ?? null;
  const maximo = Math.min(MAX_CANTIDAD_ITEM, Math.floor(seleccionado?.stock ?? MAX_CANTIDAD_ITEM));

  /** Ejecuta una escritura una sola vez a la vez y muestra el error del servidor en un diálogo. */
  const ejecutar = async (titulo: string, accion: () => Promise<DetalleCuenta>): Promise<boolean> => {
    if (enCurso.current) return false;
    enCurso.current = true;
    setEnviando(true);
    try {
      const detalle = await accion();
      queryClient.setQueryData([...CLAVE_CUENTA, cuentaId], detalle);
      invalidar();
      return true;
    } catch (err) {
      invalidar();
      await avisar({ titulo, mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
      return false;
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const agregar = async () => {
    if (!seleccionado) return;
    const listo = await ejecutar('No se agregó', () =>
      agregarItem(cuentaId, { productoId: seleccionado.id, cantidad }),
    );
    if (listo) {
      setSeleccionId(null);
      setCantidad(1);
    }
  };

  return (
    <Dialogo
      abierto
      extraAncho
      titulo={`Agregar a ${nombreMesa}`}
      mensaje="Elige un producto y la cantidad."
      onCerrar={onCerrar}
      alDevolverFoco={alDevolverFoco}
      acciones={
        <Boton variante="secundario" onClick={onCerrar}>
          Cerrar
        </Boton>
      }
    >
      <div className="flex flex-col gap-3">
        {cuenta.data && !abierta ? (
          <p className="text-sm font-semibold text-[var(--ocupada)]" role="alert">
            Esta cuenta ya fue cobrada o anulada.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-2.5 lg:col-span-7">
            <CampoTexto etiqueta="Buscar producto" valor={buscar} onCambio={setBuscar} autoComplete="off" />

            {productos.isPending ? (
              <p className="text-sm text-[var(--sec)]" aria-busy="true">
                Cargando productos…
              </p>
            ) : productos.isError && !productos.data ? (
              <Reintentar mensaje={productos.error.message} onReintentar={() => void productos.refetch()} />
            ) : visibles.length === 0 ? (
              <p className="text-sm text-[var(--sec)]">
                {productos.data?.length ? 'Ningún producto coincide.' : 'Esta sucursal no tiene productos.'}
              </p>
            ) : (
              <ul className="max-h-[38dvh] min-h-[120px] overflow-y-auto rounded-md border border-[var(--lin)]" aria-label="Productos">
                {visibles.map((p) => (
                  <FilaProducto
                    key={p.id}
                    producto={p}
                    activo={p.id === seleccionId}
                    onElegir={() => {
                      setSeleccionId(p.id);
                      setCantidad(1);
                    }}
                  />
                ))}
              </ul>
            )}

            {seleccionado ? (
              <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-[var(--linf)] bg-[var(--ele)] p-2.5">
                <span className="w-full text-xs font-semibold">{seleccionado.nombre}</span>
                <div className="flex items-center" role="group" aria-label="Cantidad">
                  <Boton
                    aria-label="Quitar una unidad"
                    className="!min-h-[var(--control-h)] !px-0 w-10 [@media(pointer:coarse)]:!min-h-[var(--control-h)] [@media(pointer:coarse)]:w-11"
                    disabled={cantidad <= 1}
                    onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                  >
                    <Icono nombre="menos" tamano={16} />
                  </Boton>
                  <output className="cifras-lg min-w-10 text-center" aria-live="polite">
                    {cantidad}
                  </output>
                  <Boton
                    aria-label="Sumar una unidad"
                    className="!min-h-[var(--control-h)] !px-0 w-10 [@media(pointer:coarse)]:!min-h-[var(--control-h)] [@media(pointer:coarse)]:w-11"
                    disabled={cantidad >= maximo}
                    onClick={() => setCantidad((c) => Math.min(maximo, c + 1))}
                  >
                    <Icono nombre="mas" tamano={16} />
                  </Boton>
                </div>
                <Boton
                  variante="primario"
                  className="flex-1 !min-h-[var(--control-h)] [@media(pointer:coarse)]:!min-h-[var(--control-h)]"
                  disabled={enviando || !abierta || maximo < 1}
                  aria-busy={enviando}
                  aria-label={`Agregar ${cantidad} de ${seleccionado.nombre} a ${nombreMesa}`}
                  onClick={() => void agregar()}
                >
                  Agregar · {formatoBs(seleccionado.precio * cantidad)}
                </Boton>
              </div>
            ) : null}
          </div>

          <section className="flex min-w-0 flex-col gap-2 lg:col-span-5 lg:border-l lg:border-[var(--lin)] lg:pl-4" aria-label="Ya consumido">
            <h3 className="etiqueta texto-secundario">Ya consumido</h3>
            {cuenta.isPending ? (
              <p className="text-sm text-[var(--sec)]" aria-busy="true">
                Cargando la cuenta…
              </p>
            ) : cuenta.isError && !cuenta.data ? (
              <Reintentar mensaje={cuenta.error.message} onReintentar={() => void cuenta.refetch()} />
            ) : cuenta.data && cuenta.data.items.length === 0 ? (
              <p className="text-sm text-[var(--sec)]">Todavía no hay consumo.</p>
            ) : cuenta.data ? (
              <>
                <ul className="flex max-h-[44dvh] flex-col divide-y divide-[var(--lin)] overflow-y-auto border-y border-[var(--lin)]">
                  {cuenta.data.items.map((item) => (
                    <FilaConsumo
                      key={item.id}
                      item={item}
                      puedeAnular={puedeAnular && abierta && item.tipo !== 'TIEMPO'}
                      abierto={anulando === item.id}
                      enviando={enviando}
                      onAbrir={() => setAnulando(item.id)}
                      onCancelar={() => setAnulando(null)}
                      onAnular={async (motivo) => {
                        const listo = await ejecutar('No se anuló', () => anularItem(cuentaId, item.id, { motivo }));
                        if (listo) setAnulando(null);
                      }}
                    />
                  ))}
                </ul>
                <p className="flex justify-between text-sm font-semibold">
                  <span>Consumo</span>
                  <span className="cifras-md">{formatoBs(cuenta.data.totales.consumo)}</span>
                </p>
              </>
            ) : null}
          </section>
        </div>
      </div>
    </Dialogo>
  );
}

function FilaProducto({
  producto,
  activo,
  onElegir,
}: {
  producto: ProductoCatalogo;
  activo: boolean;
  onElegir: () => void;
}) {
  const agotado = producto.stock !== null && producto.stock < 1;
  return (
    <li className="border-b border-[var(--lin)] last:border-b-0">
      <button
        type="button"
        aria-pressed={activo}
        disabled={agotado}
        onClick={onElegir}
        className={[
          'flex min-h-[var(--control-h)] w-full items-center gap-3 px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50',
          activo ? 'bg-[var(--txt)] text-[var(--bg)]' : '',
        ].join(' ')}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{producto.nombre}</span>
          <span className={`text-xs ${activo ? '' : 'text-[var(--sec)]'}`}>
            {producto.categoria.nombre}
            {producto.stock === null ? '' : agotado ? ' · Sin stock' : ` · Quedan ${producto.stock}`}
          </span>
        </span>
        <span className="cifras-md shrink-0">{formatoBs(producto.precio)}</span>
      </button>
    </li>
  );
}

function FilaConsumo({
  item,
  puedeAnular,
  abierto,
  enviando,
  onAbrir,
  onCancelar,
  onAnular,
}: {
  item: ItemCuentaDetalle;
  puedeAnular: boolean;
  abierto: boolean;
  enviando: boolean;
  onAbrir: () => void;
  onCancelar: () => void;
  onAnular: (motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const limpio = motivo.trim();
    if (limpio.length < 3) {
      setError('Escribe el motivo (mínimo 3 letras).');
      return;
    }
    void onAnular(limpio);
  };

  return (
    <li className="flex flex-col gap-2 py-2">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 text-sm">
          {item.cantidad} × {item.descripcion}
        </span>
        <span className="cifras-md shrink-0">{formatoBs(item.subtotal)}</span>
        {puedeAnular && !abierto ? (
          <Boton
            variante="fantasma"
            className="!px-2"
            aria-label={`Anular ${item.descripcion}`}
            onClick={() => {
              setMotivo('');
              setError('');
              onAbrir();
            }}
          >
            Anular
          </Boton>
        ) : null}
      </div>
      {abierto && puedeAnular ? (
        <form noValidate onSubmit={enviar} className="flex flex-col gap-2 rounded-md border border-[var(--linf)] bg-[var(--ele)] p-3">
          <CampoTexto
            etiqueta="Motivo de la anulación"
            variante="textoLibre"
            valor={motivo}
            onCambio={(v) => {
              setMotivo(v);
              setError('');
            }}
            mensajeError={error || undefined}
            autoComplete="off"
            disabled={enviando}
          />
          <div className="flex justify-end gap-2">
            <Boton variante="fantasma" onClick={onCancelar} disabled={enviando}>
              Volver
            </Boton>
            <Boton type="submit" variante="primario" disabled={enviando} aria-busy={enviando}>
              Anular ítem
            </Boton>
          </div>
        </form>
      ) : null}
    </li>
  );
}

function Reintentar({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2" role="alert">
      <p className="text-sm text-[var(--sec)]">{mensaje}</p>
      <Boton onClick={onReintentar}>Reintentar</Boton>
    </div>
  );
}
