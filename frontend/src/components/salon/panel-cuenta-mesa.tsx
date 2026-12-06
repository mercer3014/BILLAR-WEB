'use client';

import Image from 'next/image';
import type { DetalleCuenta, ItemCuentaDetalle, MesaSalon } from '@taco/shared';
import { Insignia } from '@/components/ui/insignia';
import { Icono } from '@/components/ui/icono';
import { formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';
import { BloqueDetalleTiempo } from '@/components/salon/bloque-detalle-tiempo';
import { numeroInsignia } from '@/utils/salon-vista';

type Props = {
  mesa: MesaSalon;
  desfaseMs: number;
  detalle: DetalleCuenta;
  puedeAnular: boolean;
  enviando: boolean;
  onSumar: (item: ItemCuentaDetalle) => void;
  onRestar: (item: ItemCuentaDetalle) => void;
  onAnular: (item: ItemCuentaDetalle) => void;
  onCobrar: () => void;
  onPreCuenta: () => void;
  onDescuento: () => void;
};

const IMAGEN_PRODUCTO = '/demo/productos/papas-fritas.webp';

export function PanelCuentaMesa({
  mesa,
  desfaseMs,
  detalle,
  puedeAnular,
  enviando,
  onSumar,
  onRestar,
  onAnular,
  onCobrar,
  onPreCuenta,
  onDescuento,
}: Props) {
  const partida = detalle.partidas.find((p) => p.estado === 'EN_JUEGO' || p.estado === 'PAUSADA');
  const consumos = detalle.items.filter((i) => i.tipo !== 'TIEMPO');
  const productos = consumos.reduce((n, i) => n + i.cantidad, 0);
  const saldo = detalle.totales.saldo;
  const cliente = mesa.partida?.cliente ?? detalle.cliente?.nombre ?? null;

  return (
    <section className="flex min-h-0 w-full shrink-0 flex-col border-[var(--lin)] bg-[var(--sup)] lg:w-[min(420px,100%)] lg:border-x">
      <header className="flex items-start justify-between gap-3 border-b border-[var(--lin)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Insignia numero={numeroInsignia(mesa)} color={mesa.colorInsignia || '#2a3a4a'} />
          <div className="min-w-0">
            <h2 className="titulo-md truncate">
              {mesa.nombre}
              {cliente ? ` · ${cliente}` : ''}
            </h2>
            <p className="text-xs text-[var(--sec)]">
              Abierta {formatoHora(new Date(detalle.abiertaEn))}
              {partida?.jugadores ? ` · ${partida.jugadores} jug.` : ''}
            </p>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-1">
        {partida || detalle.totales.tiempo > 0 ? (
          <BloqueDetalleTiempo
            partida={mesa.partida ?? undefined}
            desfaseMs={desfaseMs}
            totalTiempo={detalle.totales.tiempo}
            className="my-2"
          />
        ) : null}

        <ul className="divide-y divide-[var(--lin)]">
          {consumos.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-sm bg-[var(--ele)]">
                <Image src={IMAGEN_PRODUCTO} alt="" fill sizes="40px" className="object-cover" />
              </div>
              <div className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-auto">
                <p className="truncate text-sm font-semibold">{item.descripcion}</p>
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--sec)]">
                  <span>{formatoBs(item.precioUnitario)} c/u</span>
                </p>
              </div>
              <div className="ml-auto flex w-full shrink-0 items-center justify-end gap-1 sm:w-auto">
                <button
                  type="button"
                  className="flex min-h-[var(--control-h)] min-w-[var(--control-h)] items-center justify-center rounded-sm border border-[var(--linf)] disabled:opacity-40"
                  disabled={enviando}
                  aria-label="Quitar una unidad"
                  onClick={() => onRestar(item)}
                >
                  <Icono nombre="menos" tamano={14} />
                </button>
                <span className="cifras-sm min-w-6 text-center tabular-nums">{item.cantidad}</span>
                <button
                  type="button"
                  className="flex min-h-[var(--control-h)] min-w-[var(--control-h)] items-center justify-center rounded-sm border border-[var(--linf)] disabled:opacity-40"
                  disabled={enviando}
                  aria-label="Sumar una unidad"
                  onClick={() => onSumar(item)}
                >
                  <Icono nombre="mas" tamano={14} />
                </button>
                <span className="cifras-sm min-w-16 shrink-0 text-right tabular-nums">{formatoBs(item.subtotal)}</span>
                {puedeAnular ? (
                  <button
                    type="button"
                    className="flex min-h-[var(--control-h)] min-w-[var(--control-h)] shrink-0 items-center justify-center text-[var(--sec)]"
                    disabled={enviando}
                    aria-label={`Quitar ${item.descripcion}`}
                    onClick={() => onAnular(item)}
                  >
                    <Icono nombre="basurero" tamano={18} aria-hidden />
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <footer className="flex flex-col gap-2 border-t border-[var(--linf)] px-4 py-3">
        <div className="flex justify-between text-sm text-[var(--sec)]">
          <span>
            {productos} producto{productos === 1 ? '' : 's'}
          </span>
          <span>{formatoBs(detalle.totales.consumo)}</span>
        </div>
        <div className="flex justify-between text-sm text-[var(--sec)]">
          <span>Tiempo</span>
          <span>{formatoBs(detalle.totales.tiempo)}</span>
        </div>
        <FilaTotal saldo={saldo} />
        <button
          type="button"
          className="flex min-h-[var(--control-h)] items-center justify-center gap-2 bg-[var(--txt)] text-sm font-bold text-[var(--bg)] disabled:opacity-50"
          disabled={enviando}
          onClick={onCobrar}
        >
          <Icono nombre="cobrar" tamano={18} className="text-[var(--bg)]" />
          Cobrar {formatoBs(saldo)}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="min-h-[var(--control-h)] rounded-sm border border-[var(--linf)] text-sm font-semibold"
            onClick={onPreCuenta}
          >
            Pre-cuenta
          </button>
          <button
            type="button"
            className="min-h-[var(--control-h)] rounded-sm border border-[var(--linf)] text-sm font-semibold"
            onClick={onDescuento}
          >
            Descuento
          </button>
        </div>
      </footer>
    </section>
  );
}

function FilaTotal({ saldo }: { saldo: number }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-1">
      <span className="titulo-md">Total</span>
      <span className="cifras-xl texto-acento">{formatoBs(saldo)}</span>
    </div>
  );
}