'use client';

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
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { CampoTexto } from '@/components/ui/campos';
import { useInvalidarOperacion, useProductos } from '@/hooks/use-cuenta';
import { anularCuenta, obtenerCuenta, reimprimirTicket } from '@/services/cuentas.service';
import { ChipEstadoBarra } from '@/components/barra/chip-estado-barra';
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

  const [pestaña, setPestaña] = useState<Pestaña>('venta');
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
      if (e.key === 'F2' && pestaña === 'venta') {
        e.preventDefault();
        buscarRef.current?.focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [pestaña]);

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
    <aside className="flex min-h-0 flex-col border-[var(--lin)] bg-[var(--sup)] lg:w-[min(100%,22rem)] lg:border-l">
      <h2 className="etiqueta texto-secundario border-b border-[var(--lin)] px-4 py-2">Ticket</h2>
      <ul className="min-h-[6rem] flex-1 divide-y divide-[var(--lin)] overflow-y-auto">
        {ticket.lineas.length === 0 ? (
          <li className="px-4 py-6 text-center text-sm text-[var(--sec)]">Toca productos para armar la venta.</li>
        ) : (
          ticket.lineas.map((l) => (
            <li key={l.productoId} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <div className="min-w-0 flex-1 basis-[calc(100%-8rem)] sm:basis-auto">
                <p className="truncate text-sm font-semibold">{l.nombre}</p>
                <p className="text-xs text-[var(--sec)]">{formatoBs(l.precio)} c/u</p>
              </div>
              <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto sm:justify-end">
                <ControlCantidad
                  cantidad={l.cantidad}
                  onMenos={() => ajustarCantidad(l.productoId, -1)}
                  onMas={() => ajustarCantidad(l.productoId, 1)}
                  onQuitar={() => ajustarCantidad(l.productoId, -l.cantidad)}
                />
                <span className="cifras-sm shrink-0 text-right tabular-nums">{formatoBs(l.precio * l.cantidad)}</span>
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
    <div className="flex min-h-0 flex-1 flex-col lg:h-[calc(100dvh-64px)] lg:max-h-[calc(100dvh-64px)] lg:overflow-hidden">
      <FilaDesplazable etiqueta="Sección de ventas" className="border-b border-[var(--lin)] px-4 py-2">
        <h2 className="sr-only">Ventas</h2>
        <div className="inline-flex border border-[var(--linf)] bg-[var(--bg)]" role="tablist">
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
                'min-h-[44px] shrink-0 border-l border-[var(--lin)] px-4 text-sm font-semibold first:border-l-0',
                pestaña === id ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--sec)]',
              ].join(' ')}
              onClick={() => setPestaña(id)}
            >
              {texto}
            </button>
          ))}
        </div>
      </FilaDesplazable>

      {pestaña === 'venta' ? (
        <div className="relative flex min-h-0 flex-1 flex-col pb-14 lg:flex-row lg:pb-0">
          <CatalogoMesa
            productos={productos.data ?? []}
            cantidades={cantidades}
            enviando={enviando}
            onAgregar={agregarProducto}
            buscarRef={buscarRef}
            onEnterBuscar={(p) => p && agregarProducto(p)}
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
            datos={ventasHoy.data?.datos ?? []}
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
                    mensaje: `La cuenta N.º ${c.numero} quedó abierta. Puedes cobrarla en «Ventas de hoy», la barra superior o Caja.`,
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
    <span className="flex shrink-0 items-center gap-0.5">
      <BotonIcono icono="menos" etiqueta="Quitar uno" className="!min-h-[44px] !min-w-[44px]" onClick={onMenos} />
      <span className="cifras-sm w-6 text-center tabular-nums">{cantidad}</span>
      <BotonIcono icono="mas" etiqueta="Agregar uno" className="!min-h-[44px] !min-w-[44px]" onClick={onMas} />
      <BotonIcono icono="basurero" etiqueta="Quitar línea" className="!min-h-[44px] !min-w-[44px] text-[var(--ocupada)]" peligro onClick={onQuitar} />
    </span>
  );
}

function ListaVentasHoy({
  datos,
  cargando,
  error,
  onElegir,
}: {
  datos: FilaVentaMostrador[];
  cargando: boolean;
  error: Error | null;
  onElegir: (v: FilaVentaMostrador) => void;
}) {
  if (cargando) return <p className="p-6 text-[var(--sec)]">Cargando ventas…</p>;
  if (error) {
    return (
      <p className="p-6 text-sm text-[var(--ocupada)]" role="alert">
        {error.message}
      </p>
    );
  }
  if (datos.length === 0) {
    return <p className="p-6 text-sm text-[var(--sec)]">Todavía no hay ventas de mostrador hoy.</p>;
  }
  return (
    <ul className="divide-y divide-[var(--lin)]">
      {datos.map((v) => (
        <li key={v.id}>
          <button
            type="button"
            className="flex w-full min-h-[56px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[var(--ele)]"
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
                    {item.estadoBarra ? <ChipEstadoBarra estado={item.estadoBarra} /> : null}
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