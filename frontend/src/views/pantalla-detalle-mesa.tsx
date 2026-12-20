'use client';

import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  limiteDescuento,
  tienePermiso,
  type CodigoPermiso,
  type ItemCuentaDetalle,
  type ProductoCatalogo,
  type ResultadoCobro,
  type ResultadoDividirCuenta,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { cuentaDeMesa } from '@/components/salon/acciones-mesa';
import { CatalogoMesa } from '@/components/salon/catalogo-mesa';
import { DialogoCobrar } from '@/components/salon/dialogo-cobrar';
import { DialogoCobrado } from '@/components/salon/dialogo-cobrado';
import { DialogoDescuento } from '@/components/salon/dialogo-descuento';
import { DialogoMotivo } from '@/components/salon/dialogo-motivo';
import { DialogoDividirCuenta, motivoDividirDeshabilitado } from '@/components/salon/dialogo-dividir-cuenta';
import { DialogoTraspaso } from '@/components/salon/dialogo-traspaso';
import { PanelCuentaMesa } from '@/components/salon/panel-cuenta-mesa';
import { PanelEstadoMesa } from '@/components/salon/panel-estado-mesa';
import { Boton } from '@/components/ui/boton';
import { avisar } from '@/components/ui/dialogo';
import { CLAVE_CUENTA, useCuenta, useInvalidarOperacion, useProductos } from '@/hooks/use-cuenta';
import { CLAVE_SALON, useResumenSalon } from '@/hooks/use-resumen-salon';
import { agregarItem, anularItem, extenderTiempoSesion, pausarSesion, reanudarSesion } from '@/services/cuentas.service';
import { offsetServidorMs } from '@/utils/salon-vista';

type PestañaDetalle = 'productos' | 'cuenta' | 'mesa';

type DialogoDetalle =
  | { tipo: 'cobrar'; cuentaId?: string; etiqueta?: string }
  | { tipo: 'cobrado'; resultado: ResultadoCobro }
  | { tipo: 'traspaso' }
  | { tipo: 'descuento' }
  | { tipo: 'anular'; items: ItemCuentaDetalle[]; etiqueta: string }
  | { tipo: 'precuenta' }
  | { tipo: 'dividir' };

type Props = { mesaId: string };

export function PantallaDetalleMesa({ mesaId }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const invalidar = useInvalidarOperacion();
  const { usuario } = useSesion();
  const salon = useResumenSalon({ refetchOnMount: 'always' });
  const [pestaña, setPestaña] = useState<PestañaDetalle>('productos');
  const [dialogo, setDialogo] = useState<DialogoDetalle | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);

  const mesa = useMemo(() => salon.data?.mesas.find((m) => m.id === mesaId) ?? null, [salon.data, mesaId]);

  // Título de la pestaña con el nombre real de la mesa
  useEffect(() => {
    if (mesa) document.title = `${mesa.nombre} · TACO`;
  }, [mesa?.nombre]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuentaId = mesa ? cuentaDeMesa(mesa) : null;
  const desfaseMs = salon.data ? offsetServidorMs(salon.data.ahoraServidor, salon.dataUpdatedAt) : 0;

  const cuenta = useCuenta(cuentaId ?? '', { refetchInterval: cuentaId ? 10_000 : false, enabled: Boolean(cuentaId) });
  const productos = useProductos();

  const puede = useCallback(
    (codigo: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo),
    [usuario],
  );

  const cantidades = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const item of cuenta.data?.items ?? []) {
      if (item.tipo === 'TIEMPO' || !item.productoId) continue;
      mapa.set(item.productoId, (mapa.get(item.productoId) ?? 0) + item.cantidad);
    }
    return mapa;
  }, [cuenta.data?.items]);

  const imagenesPorProducto = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const p of productos.data ?? []) {
      const ruta = p.imagenUrl ?? p.imagen;
      if (ruta) mapa.set(p.id, ruta);
    }
    return mapa;
  }, [productos.data]);

  const ejecutar = async (titulo: string, accion: () => Promise<void>) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    try {
      await accion();
      invalidar();
    } catch (err) {
      invalidar();
      await avisar({ titulo, mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const agregarProducto = (producto: ProductoCatalogo) => {
    if (!cuentaId) return;
    void (async () => {
      try {
        const detalle = await agregarItem(cuentaId, { productoId: producto.id, cantidad: 1 });
        queryClient.setQueryData([...CLAVE_CUENTA, cuentaId], detalle);
        invalidar();
      } catch (err) {
        await avisar({
          titulo: 'No se agregó',
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      }
    })();
  };

  const sumarItem = (item: ItemCuentaDetalle) => {
    if (!item.productoId || !cuentaId) return;
    agregarProducto({
      id: item.productoId,
      codigo: '',
      nombre: item.descripcion,
      precio: item.precioUnitario,
      controlaStock: true,
      stock: null,
      categoria: { id: '', nombre: '' },
      imagen: null,
      imagenUrl: null,
    });
  };

  const restarItem = (item: ItemCuentaDetalle, cantidadGrupo: number) => {
    if (!cuentaId) return;
    if (item.cantidad > 1 && item.productoId) {
      void ejecutar('No se ajustó', async () => {
        await anularItem(cuentaId, item.id, { motivo: 'Ajuste de cantidad' });
        const detalle = await agregarItem(cuentaId, { productoId: item.productoId!, cantidad: item.cantidad - 1 });
        queryClient.setQueryData([...CLAVE_CUENTA, cuentaId], detalle);
      });
      return;
    }
    if (item.cantidad === 1 && cantidadGrupo > 1) {
      void ejecutar('No se ajustó', async () => {
        const detalle = await anularItem(cuentaId, item.id, { motivo: 'Ajuste de cantidad' });
        queryClient.setQueryData([...CLAVE_CUENTA, cuentaId], detalle);
      });
      return;
    }
    setDialogo({ tipo: 'anular', items: [item], etiqueta: item.descripcion });
  };

  const pausarOReanudar = async () => {
    if (!mesa?.partida || ocupado) return;
    setOcupado(true);
    try {
      await (mesa.estado === 'PAUSADA' ? reanudarSesion : pausarSesion)(mesa.partida.sesionId);
      await queryClient.invalidateQueries({ queryKey: CLAVE_SALON });
    } catch (err) {
      invalidar();
      await avisar({
        titulo: `No se pudo ${mesa.estado === 'PAUSADA' ? 'reanudar' : 'pausar'} la mesa`,
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setOcupado(false);
    }
  };

  const extender = () => {
    if (!mesa?.partida) return;
    void ejecutar('No se extendió el tiempo', async () => {
      await extenderTiempoSesion(mesa.partida!.sesionId, { minutos: 30 });
      await queryClient.invalidateQueries({ queryKey: CLAVE_SALON });
    });
  };

  if (salon.isPending) {
    return <p className="p-4 text-[var(--sec)]">Cargando mesa…</p>;
  }
  if (salon.isError || !mesa) {
    return (
      <div className="flex flex-col items-center gap-3 p-6 text-center">
        <p className="text-[var(--sec)]">No encontramos esa mesa.</p>
        <Link href="/salon" className="text-sm font-semibold underline">
          Volver al salón
        </Link>
      </div>
    );
  }
  if (!cuentaId || !cuenta.data) {
    return (
      <div className="flex flex-col items-center gap-3 p-6 text-center">
        <p className="text-[var(--sec)]">Esta mesa no tiene cuenta abierta.</p>
        <Boton onClick={() => router.push('/salon')}>Volver al salón</Boton>
      </div>
    );
  }

  const detalle = cuenta.data;
  const puedeCobrar = puede('cuentas.cobrar');
  const motivoSinDividir = motivoDividirDeshabilitado(puedeCobrar, detalle);

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:h-[calc(100dvh-var(--alto-barra))] lg:max-h-[calc(100dvh-var(--alto-barra))] lg:overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--lin)] px-3 py-2.5 sm:px-4">
        <Link href="/salon" className="text-sm text-[var(--sec)] hover:text-[var(--txt)]">
          Salón
        </Link>
        <span className="text-[var(--sec)]">/</span>
        <h1 className="titulo-md">{mesa.nombre}</h1>
      </header>

      <PestañasDetalle valor={pestaña} onCambiar={setPestaña} className="lg:hidden" />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <PanelResponsive visible={pestaña === 'productos'} className="lg:flex lg:flex-[1.45]">
          <CatalogoMesa
            productos={productos.data ?? []}
            cantidades={cantidades}
            enviando={enviando}
            onAgregar={agregarProducto}
          />
        </PanelResponsive>

        <PanelResponsive visible={pestaña === 'cuenta'} className="lg:flex lg:flex-1">
          <PanelCuentaMesa
            mesa={mesa}
            desfaseMs={desfaseMs}
            detalle={detalle}
            imagenesPorProducto={imagenesPorProducto}
            puedeAnular={puede('cuentas.anular_item')}
            enviando={enviando}
            onSumar={sumarItem}
            onRestar={restarItem}
            onAnular={(items) =>
              setDialogo({
                tipo: 'anular',
                items,
                etiqueta: items[0]?.descripcion ?? 'producto',
              })
            }
            onCobrar={() => setDialogo({ tipo: 'cobrar' })}
            onPreCuenta={() => setDialogo({ tipo: 'precuenta' })}
            onDescuento={() => setDialogo({ tipo: 'descuento' })}
          />
        </PanelResponsive>

        <PanelResponsive visible={pestaña === 'mesa'} className="lg:flex lg:min-h-0 lg:w-[320px] lg:flex-none xl:w-[340px]">
          <PanelEstadoMesa
            mesa={mesa}
            desfaseMs={desfaseMs}
            puedeAbrir={puede('mesas.abrir')}
            ocupado={ocupado}
            onTraspasar={() => setDialogo({ tipo: 'traspaso' })}
            onPausar={() => void pausarOReanudar()}
            onExtender={extender}
            onDividir={() => setDialogo({ tipo: 'dividir' })}
            dividirDeshabilitado={Boolean(motivoSinDividir) || ocupado}
            motivoSinDividir={motivoSinDividir}
          />
        </PanelResponsive>
      </div>

      {dialogo?.tipo === 'cobrar' ? (
        <DialogoCobrar
          cuentaId={dialogo.cuentaId ?? cuentaId}
          nombreMesa={dialogo.etiqueta ?? mesa.nombre}
          partida={mesa.partida}
          desfaseMs={desfaseMs}
          onCerrar={() => setDialogo(null)}
          onCobrado={(resultado) => setDialogo({ tipo: 'cobrado', resultado })}
        />
      ) : null}
      {dialogo?.tipo === 'cobrado' ? (
        <DialogoCobrado
          titulo={`${mesa.nombre} cobrada`}
          resultado={dialogo.resultado}
          onCerrar={() => {
            setDialogo(null);
            router.push('/salon');
          }}
        />
      ) : null}
      {dialogo?.tipo === 'dividir' ? (
        <DialogoDividirCuenta
          cuentaId={cuentaId}
          nombreMesa={mesa.nombre}
          detalle={detalle}
          onCerrar={() => setDialogo(null)}
          onDividida={(resultado: ResultadoDividirCuenta, cobrarDespues: boolean) => {
            queryClient.setQueryData([...CLAVE_CUENTA, cuentaId], resultado.original);
            invalidar();
            setDialogo(
              cobrarDespues
                ? { tipo: 'cobrar', cuentaId: resultado.nueva.id, etiqueta: `cuenta N.º ${resultado.nueva.numero}` }
                : null,
            );
          }}
        />
      ) : null}
      {dialogo?.tipo === 'traspaso' ? (
        <DialogoTraspaso
          mesa={mesa}
          mesas={salon.data?.mesas ?? []}
          onCerrar={() => setDialogo(null)}
          alDevolverFoco={() => undefined}
        />
      ) : null}
      {dialogo?.tipo === 'descuento' && puede('cuentas.descuento') ? (
        <DialogoDescuento
          cuentaId={cuentaId}
          item={null}
          base={detalle.totales.saldo}
          limite={usuario.usuario.esPropietario ? null : limiteDescuento(usuario.permisos['cuentas.descuento'])}
          onCerrar={() => setDialogo(null)}
        />
      ) : null}
      {dialogo?.tipo === 'anular' ? (
        <DialogoMotivo
          titulo={`Anular ${dialogo.etiqueta}`}
          mensaje={
            dialogo.items.length > 1
              ? 'Todas las unidades de este producto vuelven al stock.'
              : 'El producto vuelve al stock.'
          }
          textoConfirmar={dialogo.items.length > 1 ? 'Anular producto' : 'Anular ítem'}
          tituloError="No se anuló"
          modo="opciones-quitar-item"
          onConfirmar={async (motivo) => {
            let detalleNuevo = detalle;
            for (const it of dialogo.items) {
              detalleNuevo = await anularItem(cuentaId, it.id, { motivo });
            }
            queryClient.setQueryData([...CLAVE_CUENTA, cuentaId], detalleNuevo);
            invalidar();
            setDialogo(null);
          }}
          onCerrar={() => setDialogo(null)}
        />
      ) : null}
      {dialogo?.tipo === 'precuenta' ? (
        <DialogoMotivo
          titulo="Pre-cuenta"
          mensaje="Vista de la cuenta actual para que el cliente revise. Usa imprimir del navegador."
          textoConfirmar="Entendido"
          tituloError=""
          modo="solo-confirmar"
          onConfirmar={async () => {
            window.print();
          }}
          onCerrar={() => setDialogo(null)}
        />
      ) : null}
    </div>
  );
}

function PestañasDetalle({
  valor,
  onCambiar,
  className,
}: {
  valor: PestañaDetalle;
  onCambiar: (v: PestañaDetalle) => void;
  className?: string;
}) {
  const opciones: { id: PestañaDetalle; texto: string }[] = [
    { id: 'productos', texto: 'Productos' },
    { id: 'cuenta', texto: 'Cuenta' },
    { id: 'mesa', texto: 'Mesa' },
  ];
  return (
    <div className={['flex border-b border-[var(--lin)]', className].filter(Boolean).join(' ')} role="tablist">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={valor === o.id}
          className={[
            'min-h-[var(--control-h)] flex-1 text-sm font-semibold',
            valor === o.id ? 'border-b-2 border-[var(--txt)]' : 'text-[var(--sec)]',
          ].join(' ')}
          onClick={() => onCambiar(o.id)}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

function PanelResponsive({
  visible,
  children,
  className,
}: {
  visible: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={[
        visible ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'hidden',
        // El ancho de cada columna lo da className (catálogo más ancho, panel de mesa fijo, como el prototipo)
        'lg:min-h-0 lg:min-w-0 lg:flex-col',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  );
}