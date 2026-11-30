'use client';

import Image from 'next/image';
import { useSyncExternalStore, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EVENTOS_BARRA, tienePermiso, type PedidoBarra } from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { Icono } from '@/components/ui/icono';
import { useInvalidarBarra, useListaBarra } from '@/hooks/use-barra';
import { leerTicReloj, suscribirTicReloj } from '@/hooks/reloj-tic-global';
import { useTiempoReal } from '@/hooks/use-tiempo-real';
import { marcarEntregado, marcarListo, marcarPedidoListo } from '@/services/barra.service';
import { barraSilenciada, avisarNuevoPedidoBarra, fijarSilencioBarra } from '@/utils/sonido-nuevo-pedido';

type Columna = 'preparar' | 'listo';

const EVENTOS = [EVENTOS_BARRA.cambio];

function useTicBarra(): number {
  return useSyncExternalStore(suscribirTicReloj, leerTicReloj, () => 0);
}

function minutosDesde(iso: string, ahoraMs: number): number {
  return Math.max(0, Math.floor((ahoraMs - new Date(iso).getTime()) / 60_000));
}

function claseAntiguedad(minutos: number): string {
  if (minutos >= 10) return 'text-[var(--ocupada)]';
  if (minutos >= 5) return 'text-[var(--pausada)]';
  return 'text-[var(--sec)]';
}

export function PantallaBarra() {
  const { usuario } = useSesion();
  const puede = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'barra.ver');
  const invalidar = useInvalidarBarra();
  const sinConexion = useTiempoReal(EVENTOS, invalidar, usuario.sucursal?.id);
  const consulta = useListaBarra({ refetchInterval: sinConexion ? 15_000 : false, enabled: puede });
  const tic = useTicBarra();
  const [columna, setColumna] = useState<Columna>('preparar');
  const [silencio, setSilencio] = useState(barraSilenciada);
  const [enviando, setEnviando] = useState(false);
  const idsPrevios = useRef<Set<string>>(new Set());

  const pendientes = useMemo(() => {
    const pedidos: PedidoBarra[] = [];
    for (const p of consulta.data?.pedidos ?? []) {
      const items = p.items.filter((i) => i.estado === 'PENDIENTE');
      if (items.length) pedidos.push({ ...p, items });
    }
    return pedidos;
  }, [consulta.data]);

  const listos = useMemo(() => {
    const pedidos: PedidoBarra[] = [];
    for (const p of consulta.data?.pedidos ?? []) {
      const items = p.items.filter((i) => i.estado === 'LISTO');
      if (items.length) pedidos.push({ ...p, items });
    }
    return pedidos;
  }, [consulta.data]);

  useEffect(() => {
    const actuales = new Set(
      (consulta.data?.pedidos ?? []).flatMap((p) => p.items.filter((i) => i.estado === 'PENDIENTE').map((i) => i.id)),
    );
    let nuevo = false;
    for (const id of actuales) {
      if (!idsPrevios.current.has(id)) nuevo = true;
    }
    idsPrevios.current = actuales;
    if (nuevo && idsPrevios.current.size > 0) avisarNuevoPedidoBarra();
  }, [consulta.data]);

  const alternarSilencio = () => {
    setSilencio((s) => {
      const sig = !s;
      fijarSilencioBarra(sig);
      return sig;
    });
  };

  const ejecutar = useCallback(
    async (fn: () => Promise<void>) => {
      setEnviando(true);
      try {
        await fn();
        invalidar();
      } finally {
        setEnviando(false);
      }
    },
    [invalidar],
  );

  if (!puede) {
    return <p className="py-16 text-center text-[var(--sec)]">No tienes permiso para ver la barra en esta sucursal.</p>;
  }

  if (consulta.isPending) {
    return <p className="py-16 text-center text-[var(--sec)]">Cargando comandas…</p>;
  }

  if (consulta.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center text-[var(--sec)]">
        <p>Sin conexión. No se pudieron cargar las comandas.</p>
        <Boton onClick={() => void consulta.refetch()}>Reintentar</Boton>
      </div>
    );
  }

  const pedidosVista = columna === 'preparar' ? pendientes : listos;
  const vacio = pedidosVista.length === 0;

  return (
    <div className="mx-auto flex min-w-0 w-full max-w-6xl flex-col gap-4 px-4 py-4 lg:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <FilaDesplazable etiqueta="Columnas de barra" className="lg:hidden">
          <button
            type="button"
            className={`min-h-[44px] shrink-0 px-4 text-sm font-semibold ${columna === 'preparar' ? 'bg-[var(--ele)] text-[var(--txt)]' : 'text-[var(--sec)]'}`}
            onClick={() => setColumna('preparar')}
          >
            Por preparar ({pendientes.length})
          </button>
          <button
            type="button"
            className={`min-h-[44px] shrink-0 px-4 text-sm font-semibold ${columna === 'listo' ? 'bg-[var(--ele)] text-[var(--txt)]' : 'text-[var(--sec)]'}`}
            onClick={() => setColumna('listo')}
          >
            Listo ({listos.length})
          </button>
        </FilaDesplazable>
        <div className="hidden gap-2 lg:flex">
          <span className="text-sm text-[var(--sec)]">
            Por preparar: <strong className="text-[var(--txt)]">{pendientes.length}</strong> · Listos:{' '}
            <strong className="text-[var(--txt)]">{listos.length}</strong>
          </span>
        </div>
        <button
          type="button"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 border border-[var(--linf)] px-3 text-sm"
          onClick={alternarSilencio}
          aria-pressed={silencio}
        >
          <Icono nombre={silencio ? 'ojo-tachado' : 'ojo'} tamano={20} />
          {silencio ? 'Silenciado' : 'Sonido activo'}
        </button>
        {sinConexion ? <span className="text-xs text-[var(--pausada)]">Sin tiempo real · actualizando cada 15 s</span> : null}
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="hidden min-h-[50dvh] flex-col gap-3 lg:flex">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--sec)]">Por preparar</h2>
          {pendientes.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--sec)]">Nada pendiente. La barra está al día.</p>
          ) : (
            pendientes.map((p) => (
              <TarjetaPedido
                key={p.cuentaId}
                pedido={p}
                modo="preparar"
                tic={tic}
                enviando={enviando}
                onLinea={() => ejecutar(() => marcarListo(p.items[0]!.id))}
                onTodo={(id) => ejecutar(() => marcarPedidoListo(id))}
                onEntregar={(id) => ejecutar(() => marcarEntregado(id))}
                onMarcarLinea={(id) => ejecutar(() => marcarListo(id))}
              />
            ))
          )}
        </section>
        <section className="hidden min-h-[50dvh] flex-col gap-3 lg:flex">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--sec)]">Listo para entregar</h2>
          {listos.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--sec)]">Nada listo aún.</p>
          ) : (
            listos.map((p) => (
              <TarjetaPedido
                key={p.cuentaId}
                pedido={p}
                modo="listo"
                tic={tic}
                enviando={enviando}
                onLinea={() => {}}
                onTodo={() => {}}
                onEntregar={(id) => ejecutar(() => marcarEntregado(id))}
                onMarcarLinea={(id) => ejecutar(() => marcarEntregado(id))}
              />
            ))
          )}
        </section>

        <section className="flex flex-col gap-3 lg:hidden">
          {vacio ? (
            <p className="py-12 text-center text-sm text-[var(--sec)]">
              {columna === 'preparar' ? 'Nada pendiente. Buen trabajo.' : 'Nada listo para entregar.'}
            </p>
          ) : (
            pedidosVista.map((p) => (
              <TarjetaPedido
                key={p.cuentaId}
                pedido={p}
                modo={columna}
                tic={tic}
                enviando={enviando}
                onLinea={() => {}}
                onTodo={(id) => ejecutar(() => marcarPedidoListo(id))}
                onEntregar={(id) => ejecutar(() => marcarEntregado(id))}
                onMarcarLinea={(id) =>
                  ejecutar(() => (columna === 'preparar' ? marcarListo(id) : marcarEntregado(id)))
                }
              />
            ))
          )}
        </section>
      </div>
    </div>
  );
}

function TarjetaPedido({
  pedido,
  modo,
  tic,
  enviando,
  onTodo,
  onMarcarLinea,
}: {
  pedido: PedidoBarra;
  modo: Columna;
  tic: number;
  enviando: boolean;
  onLinea: () => void;
  onTodo: (cuentaId: string) => void;
  onEntregar: (itemId: string) => void;
  onMarcarLinea: (itemId: string) => void;
}) {
  const min = minutosDesde(pedido.pedidoEn, tic);
  const edad =
    min < 1 ? 'ahora' : min === 1 ? 'hace 1 min' : min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h`;

  return (
    <article className="border border-[var(--lin)] bg-[var(--sup)] p-3">
      <header className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">{pedido.destino}</h3>
          <p className={`text-xs ${claseAntiguedad(min)}`}>{edad}</p>
          {pedido.nota ? <p className="mt-0.5 text-xs text-[var(--sec)]">Nota: {pedido.nota}</p> : null}
          <p className="text-[10px] text-[var(--sec)]">Cargó {pedido.cargadoPor}</p>
        </div>
        {modo === 'preparar' && pedido.items.length > 1 ? (
          <Boton className="!min-h-[44px]" disabled={enviando} onClick={() => onTodo(pedido.cuentaId)}>
            Todo listo
          </Boton>
        ) : null}
      </header>
      <ul className="divide-y divide-[var(--lin)]">
        {pedido.items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              disabled={enviando}
              className="flex w-full min-h-[52px] items-center gap-3 py-2 text-left disabled:opacity-50"
              onClick={() => onMarcarLinea(item.id)}
            >
              <div className="relative h-12 w-12 shrink-0 bg-[var(--ele)]">
                {item.imagenUrl ? (
                  <Image src={item.imagenUrl} alt="" fill sizes="48px" className="object-cover" />
                ) : null}
              </div>
              <span className="cifras-md min-w-[2.5rem] text-center text-2xl font-bold tabular-nums">{item.cantidad}</span>
              <span className="min-w-0 flex-1 text-sm font-semibold">{item.descripcion}</span>
              {modo === 'listo' ? (
                <span className="text-xs font-semibold uppercase text-[var(--neon)]">Entregado</span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}