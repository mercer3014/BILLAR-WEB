'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { type DetalleCuenta, type ItemCuentaDetalle, type ResultadoDividirCuenta } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { Dialogo } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { useInvalidarOperacion } from '@/hooks/use-cuenta';
import { dividirCuenta } from '@/services/cuentas.service';
import { nuevaClaveIdempotencia } from '@/utils/clave-idempotencia';
import { formatoBs } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-dividir-cuenta';

type Props = {
  cuentaId: string;
  nombreMesa: string;
  detalle: DetalleCuenta;
  onCerrar: () => void;
  onDividida: (resultado: ResultadoDividirCuenta, cobrarDespues: boolean) => void;
};

type Linea = { item: ItemCuentaDetalle; activo: boolean; cantidad: number };

function itemsDivisibles(detalle: DetalleCuenta): ItemCuentaDetalle[] {
  return detalle.items.filter(
    (i) => (i.tipo === 'PRODUCTO' || i.tipo === 'SERVICIO') && i.descuento <= 0,
  );
}

function montoMovido(linea: Linea): number {
  if (!linea.activo) return 0;
  if (linea.cantidad >= linea.item.cantidad) return linea.item.subtotal;
  return Number((linea.item.precioUnitario * linea.cantidad).toFixed(2));
}

export function DialogoDividirCuenta({ cuentaId, nombreMesa, detalle, onCerrar, onDividida }: Props) {
  const invalidar = useInvalidarOperacion();
  const divisibles = useMemo(() => itemsDivisibles(detalle), [detalle]);
  const [lineas, setLineas] = useState<Linea[]>(() =>
    divisibles.map((item) => ({ item, activo: false, cantidad: item.cantidad })),
  );
  const [clave] = useState(nuevaClaveIdempotencia);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);

  const nuevoTotal = lineas.reduce((suma, l) => suma + montoMovido(l), 0);
  const quedaMesa = Math.max(0, Number((detalle.totales.saldo - nuevoTotal).toFixed(2)));
  const elegidos = lineas.filter((l) => l.activo && l.cantidad > 0);

  const alternar = (id: string, activo: boolean) => {
    setLineas((prev) =>
      prev.map((l) => (l.item.id === id ? { ...l, activo, cantidad: activo ? l.cantidad : l.item.cantidad } : l)),
    );
  };

  const ajustar = (id: string, delta: number) => {
    setLineas((prev) =>
      prev.map((l) => {
        if (l.item.id !== id) return l;
        const max = l.item.cantidad;
        const cantidad = Math.min(max, Math.max(1, l.cantidad + delta));
        return { ...l, cantidad, activo: true };
      }),
    );
  };

  const enviar = async (cobrarDespues: boolean) => {
    if (enCurso.current || elegidos.length === 0) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    try {
      const resultado = await dividirCuenta(cuentaId, {
        items: elegidos.map((l) => ({ itemId: l.item.id, cantidad: l.cantidad })),
        claveIdempotencia: clave,
      });
      invalidar();
      onDividida(resultado, cobrarDespues);
    } catch (err) {
      invalidar();
      setError(err instanceof Error ? err.message : 'No se pudo dividir la cuenta.');
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void enviar(true);
  };

  return (
    <Dialogo
      abierto
      titulo={`Dividir cuenta · ${nombreMesa}`}
      mensaje="Elige qué consumo se cobra aparte. El tiempo de mesa se queda aquí."
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton disabled={enviando || elegidos.length === 0} onClick={() => void enviar(false)}>
            {enviando ? 'Dividiendo…' : 'Solo dividir'}
          </Boton>
          <Boton
            type="submit"
            form={ID_FORMULARIO}
            variante="primario"
            disabled={enviando || elegidos.length === 0}
            aria-busy={enviando}
          >
            {enviando ? 'Dividiendo…' : 'Dividir y cobrar'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={onSubmit} className="flex min-h-0 flex-col gap-2.5">
        {error ? (
          <p className="rounded-md border-2 border-[var(--ocupada)] bg-[rgba(255,107,0,0.1)] px-3 py-2 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <ul
          className="flex max-h-[min(340px,42dvh)] flex-col gap-1 overflow-y-auto rounded-md border border-[var(--lin)]"
          aria-label="Ítems divisibles"
        >
          {lineas.map((linea) => (
            <li key={linea.item.id} className="flex items-center gap-2 border-b border-[var(--linf)] px-2 py-2 last:border-0">
              <label className="flex min-h-[var(--control-h)] min-w-0 flex-1 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0"
                  aria-label={`Cobrar aparte ${linea.item.descripcion}`}
                  checked={linea.activo}
                  disabled={enviando}
                  onChange={(e) => alternar(linea.item.id, e.target.checked)}
                />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-semibold">{linea.item.descripcion}</span>
                  <span className="text-xs text-[var(--sec)]">
                    {linea.item.cantidad} × {formatoBs(linea.item.precioUnitario)}
                  </span>
                </span>
              </label>
              {linea.item.cantidad > 1 ? (
                <div className="flex shrink-0 items-center" role="group" aria-label={`Cantidad de ${linea.item.descripcion}`}>
                  <Boton
                    aria-label="Quitar una unidad"
                    className="!min-h-[var(--control-h)] !px-0 w-10 [@media(pointer:coarse)]:!min-h-[var(--control-h)] [@media(pointer:coarse)]:w-11"
                    disabled={!linea.activo || enviando || linea.cantidad <= 1}
                    onClick={() => ajustar(linea.item.id, -1)}
                  >
                    <Icono nombre="menos" tamano={16} />
                  </Boton>
                  <output className="cifras-md min-w-8 text-center" aria-live="polite">
                    {linea.cantidad}
                  </output>
                  <Boton
                    aria-label="Sumar una unidad"
                    className="!min-h-[var(--control-h)] !px-0 w-10 [@media(pointer:coarse)]:!min-h-[var(--control-h)] [@media(pointer:coarse)]:w-11"
                    disabled={!linea.activo || enviando || linea.cantidad >= linea.item.cantidad}
                    onClick={() => ajustar(linea.item.id, 1)}
                  >
                    <Icono nombre="mas" tamano={16} />
                  </Boton>
                </div>
              ) : null}
              <span className="cifras-sm w-[4.5rem] shrink-0 text-right">{formatoBs(linea.item.subtotal)}</span>
            </li>
          ))}
        </ul>

        <p className="text-center text-sm font-semibold" aria-live="polite">
          Cuenta nueva: {formatoBs(nuevoTotal)} · Queda en la mesa: {formatoBs(quedaMesa)}
        </p>
      </form>
    </Dialogo>
  );
}

export function motivoDividirDeshabilitado(
  puedeCobrar: boolean,
  detalle: DetalleCuenta | undefined,
): string | undefined {
  if (!puedeCobrar) return 'No tienes permiso para cobrar cuentas.';
  if (!detalle) return 'Cargando la cuenta…';
  if (detalle.descuentos.length > 0 || detalle.items.some((i) => i.descuento > 0)) {
    return 'Quita el descuento antes de dividir.';
  }
  if (detalle.pagos.length > 0) return 'Hay pagos registrados: no se puede dividir.';
  if (itemsDivisibles(detalle).length === 0) return 'No hay productos ni servicios que se puedan dividir.';
  return undefined;
}