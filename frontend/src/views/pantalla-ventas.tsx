'use client';

import Image from 'next/image';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  tienePermiso,
  type ClienteCredito,
  type FilaVentaMostrador,
  type ProductoCatalogo,
  type ResultadoCobro,
} from '@taco/shared';
import { CatalogoMesa } from '@/components/salon/catalogo-mesa';
import { BuscadorCliente } from '@/components/salon/buscador-cliente';
import { DialogoCobrar } from '@/components/salon/dialogo-cobrar';
import { DialogoCobrado } from '@/components/salon/dialogo-cobrado';
import { DialogoMotivo } from '@/components/salon/dialogo-motivo';
import { ImpresionTicket, PapelTicket } from '@/components/salon/ticket-cobro';
import { HojaLateral } from '@/components/layout/hoja-lateral';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { CampoTexto } from '@/components/ui/campos';
import { useInvalidarOperacion, useProductos } from '@/hooks/use-cuenta';
import { anularCuenta, obtenerCuenta, reimprimirTicket } from '@/services/cuentas.service';
import { crearVenta, listarVentas } from '@/services/ventas.service';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { formatoFechaHoraCorta, formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

export const CLAVE_VENTAS = ['ventas'] as const;
const CLAVE_TICKET = 'taco:ticket-mostrador';

type Pestaña = 'venta' | 'hoy';

type LineaTicket = {
  productoId: string;
  nombre: string;
  precio: number;
  cantidad: number;
};

type TicketGuardado = {
  lineas: LineaTicket[];
  cliente: ClienteCredito | null;
  nota: string;
};

type Dialogo =
  | { tipo: 'cobrar'; cuentaId: string }
  | { tipo: 'cobrado'; resultado: ResultadoCobro }
  | { tipo: 'detalle'; venta: FilaVentaMostrador }
  | { tipo: 'anular'; cuentaId: string; numero: number }
  | { tipo: 'ticket' };

export function PantallaVentas() {
  const { usuario } = useSesion();
  const invalidar = useInvalidarOperacion();
  const queryClient = useQueryClient();
  const productos = useProductos();
  const buscarRef = useRef<HTMLInputElement>(null);
  const primeroVisibleRef = useRef<ProductoCatalogo | undefined>(undefined);

  const [pestaña, setPestaña] = useState<Pestaña>('venta');
  const [busqueda, setBusqueda] = useState<Record<Pestaña, string>>({ venta: '', hoy: '' });
  const [ticket, setTicket] = useState<TicketGuardado>(() => leerTicket());
  const [ticketMovil, setTicketMovil] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [copia, setCopia] = useState<Awaited<ReturnType<typeof reimprimirTicket>> | null>(null);

  const puedeCobrar = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'cuentas.cobrar');
  const puedeAnular = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'cuentas.anular');

  useEffect(() => {
    sessionStorage.setItem(CLAVE_TICKET, JSON.stringify(ticket));
  }, [ticket]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        buscarRef.current?.focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const ventasHoy = useQuery({
    queryKey: [...CLAVE_VENTAS, 'hoy'],
    queryFn: () => listarVentas({ pagina: 1, porPagina: 100 }),
    enabled: puedeCobrar,
    staleTime: 0,
  });

  const total = useMemo(
    () => ticket.lineas.reduce((s, l) => s + l.precio * l.cantidad, 0),
    [ticket.lineas],
  );
  const cantidades = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of ticket.lineas) m.set(l.productoId, l.cantidad);
    return m;
  }, [ticket.lineas]);
  // Imagen de cada producto del ticket, tomada del catálogo ya cargado (sin llamadas nuevas).
  const imagenes = useMemo(() => {
    const m = new Map<string, string | null>();
    for (const p of productos.data ?? []) m.set(p.id, p.imagenUrl ?? p.imagen ?? null);
    return m;
  }, [productos.data]);

  const agregarProducto = (producto: ProductoCatalogo) => {
    setTicket((t) => {
      const idx = t.lineas.findIndex((l) => l.productoId === producto.id);
      if (idx >= 0) {
        const copiaLineas = [...t.lineas];
        copiaLineas[idx] = { ...copiaLineas[idx]!, cantidad: copiaLineas[idx]!.cantidad + 1 };
        return { ...t, lineas: copiaLineas };
      }
      return {
        ...t,
        lineas: [
          ...t.lineas,
          {
            productoId: producto.id,
            nombre: producto.nombre,
            precio: producto.precio,
            cantidad: 1,
          },
        ],
      };
    });
  };

  const ajustarCantidad = (productoId: string, delta: number) => {
    setTicket((t) => ({
      ...t,
      lineas: t.lineas
        .map((l) => (l.productoId === productoId ? { ...l, cantidad: l.cantidad + delta } : l))
        .filter((l) => l.cantidad > 0),
    }));
  };

  const cobrarTicket = async () => {
    if (ticket.lineas.length === 0 || enviando) return;
    setEnviando(true);
    const clave = nuevaClaveIdempotencia();
    try {
      const detalle = await crearVenta({
        items: ticket.lineas.map((l) => ({ productoId: l.productoId, cantidad: l.cantidad })),
        clienteId: ticket.cliente?.id,
        nota: ticket.nota.trim() || undefined,
        claveIdempotencia: clave,
      });
      // Los productos ya están en la cuenta creada: el ticket se vacía ya, para que un segundo
      // «Cobrar» (p. ej. tras un corte de red) no cree otra venta ni descuente stock dos veces.
      vaciarTicket(setTicket);
      invalidar();
      void queryClient.invalidateQueries({ queryKey: CLAVE_VENTAS });
      setDialogo({ tipo: 'cobrar', cuentaId: detalle.id });
    } catch (err) {
      await avisar({
        titulo: 'No se registró la venta',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEnviando(false);
    }
  };

  const panelTicket = (
    <aside className="flex min-h-0 flex-col border-[var(--lin)] bg-[var(--sup)] lg:w-[min(100%,22rem)] lg:overflow-y-auto lg:overflow-x-hidden lg:overscroll-contain lg:border-l">
      <h2 className="etiqueta texto-secundario border-b border-[var(--lin)] px-3 py-2">Ticket</h2>
      <ul className="divide-y divide-[var(--lin)]">
        {ticket.lineas.length === 0 ? (
          <li className="px-3 py-6 text-center text-sm text-[var(--sec)]">Toca productos para armar la venta.</li>
        ) : (
          ticket.lineas.map((l) => (
            <li key={l.productoId} className="flex items-center gap-2.5 px-3 py-1.5">
              <MiniaturaProducto nombre={l.nombre} src={imagenes.get(l.productoId) ?? null} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold" title={l.nombre}>
                    {l.nombre}
                  </p>
                  <span className="cifras-sm shrink-0 font-semibold tabular-nums">{formatoBs(l.precio * l.cantidad)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-[var(--sec)]">{formatoBs(l.precio)} c/u</span>
                  <ControlCantidad
                    cantidad={l.cantidad}
                    onMenos={() => ajustarCantidad(l.productoId, -1)}
                    onMas={() => ajustarCantidad(l.productoId, 1)}
                    onQuitar={() => ajustarCantidad(l.productoId, -l.cantidad)}
                  />
                </div>
              </div>
            </li>
          ))
        )}
      </ul>
      <div className="flex shrink-0 flex-col gap-2 border-t border-[var(--lin)] p-3">
        {puedeCobrar ? (
          <BuscadorCliente
            elegido={ticket.cliente}
            onElegir={(c) => setTicket((t) => ({ ...t, cliente: c }))}
          />
        ) : null}
        <CampoTexto
          etiqueta="Nota (opcional)"
          valor={ticket.nota}
          onCambio={(nota) => setTicket((t) => ({ ...t, nota }))}
          variante="textoLibre"
          maxLength={300}
        />
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t border-[var(--lin)] bg-[var(--sup)] p-3 lg:sticky lg:bottom-0 lg:mt-auto">
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">Total</span>
          <span className="titulo-lg tabular-nums">{formatoBs(total)}</span>
        </p>
        <Boton
          variante="primario"
          className="min-h-[48px] w-full"
          disabled={ticket.lineas.length === 0 || enviando}
          onClick={() => void cobrarTicket()}
        >
          Cobrar {formatoBs(total)}
        </Boton>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:h-[calc(100dvh-var(--alto-barra))] lg:max-h-[calc(100dvh-var(--alto-barra))] lg:overflow-hidden">
      {/* Pestañas y buscador en una sola fila: el catálogo empieza más arriba */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--lin)] px-3 py-2 sm:flex-nowrap sm:px-4">
        <h2 className="sr-only">Ventas</h2>
        <div
          className="inline-flex shrink-0 overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--bg)]"
          role="tablist"
          aria-label="Sección de ventas"
        >
          {(
            [
              ['venta', 'Punto de venta'],
              ['hoy', 'Ventas de hoy'],
            ] as const
          ).map(([id, texto]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={pestaña === id}
              className={[
                'h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--lin)] px-2.5 text-sm font-semibold first:border-l-0 sm:px-4',
                pestaña === id ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--sec)] hover:bg-[var(--ele)] hover:text-[var(--txt)]',
              ].join(' ')}
              onClick={() => setPestaña(id)}
            >
              {texto}
            </button>
          ))}
        </div>
        <label className="flex h-[var(--control-h)] min-w-[6rem] flex-1 items-center gap-2 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-3 focus-within:border-[var(--txt)]">
          <Icono nombre="buscar" tamano={18} className="shrink-0 text-[var(--sec)]" />
          <input
            ref={buscarRef}
            type="search"
            value={busqueda[pestaña]}
            onChange={(e) => {
              const texto = e.target.value;
              setBusqueda((b) => ({ ...b, [pestaña]: texto }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && pestaña === 'venta') {
                e.preventDefault();
                const primero = primeroVisibleRef.current;
                if (primero) agregarProducto(primero);
              }
            }}
            placeholder={pestaña === 'venta' ? 'Buscar producto' : 'Buscar venta'}
            title={
              pestaña === 'venta'
                ? 'F2 para buscar; Enter agrega el primer producto'
                : 'Busca por número, producto o cliente'
            }
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            aria-label={pestaña === 'venta' ? 'Buscar producto' : 'Buscar venta de hoy'}
          />
        </label>
      </div>

      {pestaña === 'venta' ? (
        <div className="relative flex min-h-0 flex-1 flex-col pb-14 lg:flex-row lg:pb-0">
          <CatalogoMesa
            productos={productos.data ?? []}
            cantidades={cantidades}
            enviando={enviando}
            onAgregar={agregarProducto}
            busquedaExterna={busqueda.venta}
            primeroVisibleRef={primeroVisibleRef}
          />
          <div className="hidden min-h-0 lg:flex">{panelTicket}</div>
          <button
            type="button"
            className="fixed inset-x-0 bottom-[56px] z-20 flex min-h-[52px] items-center justify-between border-t border-[var(--linf)] bg-[var(--sup)] px-4 text-sm font-semibold lg:hidden"
            onClick={() => setTicketMovil(true)}
          >
            <span>
              Ticket · {ticket.lineas.length} {ticket.lineas.length === 1 ? 'producto' : 'productos'}
            </span>
            <span className="cifras-md">{formatoBs(total)} →</span>
          </button>
          {ticketMovil ? (
            <HojaLateral abierto titulo="Ticket" onCerrar={() => setTicketMovil(false)}>
              {panelTicket}
            </HojaLateral>
          ) : null}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ListaVentasHoy
            datos={filtrarVentas(ventasHoy.data?.datos ?? [], busqueda.hoy)}
            hayVentas={(ventasHoy.data?.datos.length ?? 0) > 0}
            cargando={ventasHoy.isPending}
            error={ventasHoy.error}
            onElegir={(v) => setDialogo({ tipo: 'detalle', venta: v })}
          />
        </div>
      )}

      {dialogo?.tipo === 'cobrar' ? (
        <DialogoCobrar
          cuentaId={dialogo.cuentaId}
          nombreMesa={`cuenta de mostrador`}
          onCerrar={() => {
            void (async () => {
              setDialogo(null);
              try {
                const c = await obtenerCuenta(dialogo.cuentaId);
                if (c.estado === 'ABIERTA') {
                  await avisar({
                    titulo: 'Venta en «Por cobrar»',
                    mensaje: `La cuenta N.º ${c.numero} quedó abierta. Puedes cobrarla en «Ventas de hoy» o en Caja.`,
                  });
                }
              } catch {
                /* cuenta ya no visible */
              }
            })();
          }}
          onCobrado={(resultado) => {
            setDialogo({ tipo: 'cobrado', resultado });
            vaciarTicket(setTicket);
            invalidar();
            void queryClient.invalidateQueries({ queryKey: CLAVE_VENTAS });
          }}
        />
      ) : null}
      {dialogo?.tipo === 'cobrado' ? (
        <DialogoCobrado
          titulo={`Cuenta N.º ${dialogo.resultado.numero} ${dialogo.resultado.fiado ? 'fiada' : 'cobrada'}`}
          resultado={dialogo.resultado}
          onCerrar={() => setDialogo(null)}
        />
      ) : null}
      {dialogo?.tipo === 'detalle' ? (
        <DetalleVentaDialogo
          venta={dialogo.venta}
          puedeCobrar={puedeCobrar}
          puedeAnular={puedeAnular}
          onCerrar={() => setDialogo(null)}
          onCobrar={() => setDialogo({ tipo: 'cobrar', cuentaId: dialogo.venta.id })}
          onAnular={() => setDialogo({ tipo: 'anular', cuentaId: dialogo.venta.id, numero: dialogo.venta.numero })}
          onReimprimir={async () => {
            try {
              setCopia(await reimprimirTicket(dialogo.venta.id));
            } catch (err) {
              await avisar({ titulo: 'No se pudo imprimir', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
            }
          }}
        />
      ) : null}
      {dialogo?.tipo === 'anular' ? (
        <DialogoMotivo
          titulo="¿Anular la venta?"
          mensaje={`La cuenta N.º ${dialogo.numero} se anulará por completo.`}
          textoConfirmar="Anular"
          tituloError="No se anuló"
          onConfirmar={async (motivo) => {
            await anularCuenta(dialogo.cuentaId, { motivo });
            invalidar();
            void queryClient.invalidateQueries({ queryKey: CLAVE_VENTAS });
            setDialogo(null);
          }}
          onCerrar={() => setDialogo(null)}
        />
      ) : null}
      {copia ? (
        <>
          <Dialogo
            abierto
            titulo={`Ticket N.º ${copia.numero}`}
            mensaje="Se abrió el diálogo de impresión del navegador."
            onCerrar={() => setCopia(null)}
            acciones={
              <Boton variante="primario" onClick={() => setCopia(null)}>
                Cerrar
              </Boton>
            }
          >
            <div className="flex justify-center">
              <PapelTicket ticket={copia} />
            </div>
          </Dialogo>
          <ImpresionTicket ticket={copia} />
        </>
      ) : null}
    </div>
  );
}

/** Miniatura del producto en la fila del ticket; sin imagen, un cuadrito con la inicial. */
function MiniaturaProducto({ nombre, src }: { nombre: string; src: string | null }) {
  if (!src) {
    return (
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xs bg-[var(--ele)] text-sm font-semibold text-[var(--sec)]"
        aria-hidden
      >
        {nombre.trim().charAt(0).toUpperCase() || '·'}
      </span>
    );
  }
  return (
    <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xs bg-[var(--ele)]" aria-hidden>
      <Image src={src} alt="" fill sizes="36px" className="object-cover" />
    </span>
  );
}

const CLASE_PASO =
  '!h-8 !min-h-8 !w-8 !min-w-8 !rounded-full [@media(pointer:coarse)]:!h-11 [@media(pointer:coarse)]:!min-h-[var(--control-h)] [@media(pointer:coarse)]:!w-11 [@media(pointer:coarse)]:!min-w-11';

function ControlCantidad({
  cantidad,
  onMenos,
  onMas,
  onQuitar,
}: {
  cantidad: number;
  onMenos: () => void;
  onMas: () => void;
  onQuitar: () => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {/* Contador compacto en escritorio; en pantallas táctiles cada botón vuelve a 44 px */}
      <span className="flex items-center rounded-full border border-[var(--lin)]">
        <BotonIcono icono="menos" etiqueta="Quitar uno" className={CLASE_PASO} onClick={onMenos} />
        <span className="cifras-sm w-6 text-center tabular-nums">{cantidad}</span>
        <BotonIcono icono="mas" etiqueta="Agregar uno" className={CLASE_PASO} onClick={onMas} />
      </span>
      <BotonIcono icono="basurero" etiqueta="Quitar línea" className={CLASE_PASO} peligro onClick={onQuitar} />
    </span>
  );
}

function ListaVentasHoy({
  datos,
  hayVentas,
  cargando,
  error,
  onElegir,
}: {
  datos: FilaVentaMostrador[];
  /** Hay ventas hoy aunque la búsqueda no encuentre ninguna */
  hayVentas: boolean;
  cargando: boolean;
  error: Error | null;
  onElegir: (v: FilaVentaMostrador) => void;
}) {
  if (cargando) return <p className="p-4 text-[var(--sec)]">Cargando ventas…</p>;
  if (error) {
    return (
      <p className="p-4 text-sm text-[var(--ocupada)]" role="alert">
        {error.message}
      </p>
    );
  }
  if (datos.length === 0) {
    return (
      <p className="p-4 text-sm text-[var(--sec)]">
        {hayVentas ? 'Ninguna venta de hoy coincide con la búsqueda.' : 'Todavía no hay ventas de mostrador hoy.'}
      </p>
    );
  }
  return (
    <ul className="divide-y divide-[var(--lin)]">
      {datos.map((v) => (
        <li key={v.id}>
          <button
            type="button"
            className="flex w-full min-h-[56px] flex-wrap items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[var(--ele)]"
            onClick={() => onElegir(v)}
          >
            <span className="min-w-0 flex-1 text-sm">
              <b>N.º {v.numero}</b> · {formatoHora(v.hora)}
              <span className="block truncate text-xs text-[var(--sec)]">{v.itemsResumen}</span>
            </span>
            <span className="text-xs font-semibold uppercase text-[var(--sec)]">{v.estado}</span>
            <span className="cifras-md tabular-nums">{formatoBs(v.total)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function DetalleVentaDialogo({
  venta,
  puedeCobrar,
  puedeAnular,
  onCerrar,
  onCobrar,
  onAnular,
  onReimprimir,
}: {
  venta: FilaVentaMostrador;
  puedeCobrar: boolean;
  puedeAnular: boolean;
  onCerrar: () => void;
  onCobrar: () => void;
  onAnular: () => void;
  onReimprimir: () => void;
}) {
  const detalle = useQuery({ queryKey: ['cuentas', venta.id], queryFn: () => obtenerCuenta(venta.id) });
  const metodos = venta.metodosPago.length ? venta.metodosPago.join(', ') : '—';
  return (
    <Dialogo
      abierto
      titulo={`Venta N.º ${venta.numero}`}
      mensaje={`${formatoFechaHoraCorta(venta.hora)} · ${venta.estado}`}
      onCerrar={onCerrar}
      acciones={
        <div className="flex flex-wrap justify-end gap-2">
          <Boton onClick={onReimprimir}>Reimprimir comprobante</Boton>
          {venta.estado === 'ABIERTA' && puedeAnular ? <Boton onClick={onAnular}>Anular</Boton> : null}
          {venta.estado === 'ABIERTA' && puedeCobrar ? (
            <Boton variante="primario" onClick={onCobrar}>
              Cobrar
            </Boton>
          ) : null}
          <Boton onClick={onCerrar}>Cerrar</Boton>
        </div>
      }
    >
      <dl className="grid gap-2 text-sm">
        <div>
          <dt className="text-[var(--sec)]">Ítems</dt>
          <dd>
            {detalle.data ? (
              <ul className="mt-1 space-y-1">
                {detalle.data.items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-2">
                    <span>
                      {item.cantidad} × {item.descripcion}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              venta.itemsResumen
            )}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--sec)]">Total</dt>
          <dd className="cifras-md">{formatoBs(venta.total)}</dd>
        </div>
        <div>
          <dt className="text-[var(--sec)]">Métodos</dt>
          <dd>{metodos}</dd>
        </div>
        {venta.cliente ? (
          <div>
            <dt className="text-[var(--sec)]">Cliente</dt>
            <dd>{venta.cliente}</dd>
          </div>
        ) : null}
        {venta.cuentaOrigenNumero ? (
          <div>
            <dt className="text-[var(--sec)]">Origen</dt>
            <dd>Dividida de la cuenta #{venta.cuentaOrigenNumero}</dd>
          </div>
        ) : null}
      </dl>
    </Dialogo>
  );
}

/** Filtra las ventas de hoy por número, productos o cliente (sin distinguir tildes ni mayúsculas). */
function filtrarVentas(datos: FilaVentaMostrador[], texto: string): FilaVentaMostrador[] {
  const normalizar = (t: string) =>
    t
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const q = normalizar(texto.trim().replace(/^n\.?º?\s*/i, ''));
  if (!q) return datos;
  return datos.filter((v) => normalizar(`${v.numero} ${v.itemsResumen} ${v.cliente ?? ''}`).includes(q));
}

function leerTicket(): TicketGuardado {
  if (typeof sessionStorage === 'undefined') return { lineas: [], cliente: null, nota: '' };
  try {
    const raw = sessionStorage.getItem(CLAVE_TICKET);
    if (!raw) return { lineas: [], cliente: null, nota: '' };
    const parsed = JSON.parse(raw) as TicketGuardado;
    if (!Array.isArray(parsed.lineas)) return { lineas: [], cliente: null, nota: '' };
    return { lineas: parsed.lineas, cliente: parsed.cliente ?? null, nota: parsed.nota ?? '' };
  } catch {
    return { lineas: [], cliente: null, nota: '' };
  }
}

function vaciarTicket(setter: (fn: (t: TicketGuardado) => TicketGuardado) => void) {
  setter(() => ({ lineas: [], cliente: null, nota: '' }));
}