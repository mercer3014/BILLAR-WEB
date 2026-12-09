'use client';

import { formatoHora } from '@/utils/fecha';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { calcularCobroTiempo, type MesaSalon } from '@taco/shared';
import {
  cuentaDeMesa,
  mostrarControlPausa,
  puedeAbrirse,
  type AlAccionarMesa,
  type PermisosMesa,
} from '@/components/salon/acciones-mesa';
import { Insignia } from '@/components/ui/insignia';
import { Icono } from '@/components/ui/icono';
import { formatoBs, formatoCronometro } from '@/utils/formato';
import {
  descripcionMesa,
  entradaCalculoDesdePartida,
  imagenMesa,
  numeroInsignia,
  segundosJugados,
} from '@/utils/salon-vista';

const colorEstado: Record<MesaSalon['estado'], string> = {
  LIBRE: 'var(--libre)',
  OCUPADA: 'var(--ocupada)',
  EXCEDIDA: 'var(--excedida)',
  PAUSADA: 'var(--pausada)',
  RESERVADA: 'var(--reservada)',
  INACTIVA: 'var(--sec)',
  MANTENIMIENTO: 'var(--sec)',
};

const CLASES_BOTON_FOTO = [
  'flex h-9 min-w-9 items-center justify-center rounded-sm border border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)]',
  'transition-[color,background-color,border-color,transform] duration-150 hover:border-[var(--txt)] hover:bg-[var(--ele)]',
  'active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50',
].join(' ');

const CLASES_BOTON_ACCION_FOTO =
  'flex h-9 min-h-9 flex-1 items-center justify-center gap-1.5 rounded-sm text-sm font-bold';

const ETIQUETA_ESTADO: Record<MesaSalon['estado'], string> = {
  LIBRE: 'LIBRE',
  OCUPADA: 'EN USO',
  EXCEDIDA: 'EXCEDIDA',
  PAUSADA: 'EN PAUSA',
  RESERVADA: 'RESERVADA',
  INACTIVA: 'INACTIVA',
  MANTENIMIENTO: 'MANT.',
};

type PropsTarjetaMesa = {
  mesa: MesaSalon;
  ahora: Date;
  /** Reloj con segundos reales; si no viene, se usa `ahora`. */
  ahoraMsVivo?: number;
  destacada?: boolean;
  permisos: PermisosMesa;
  /** Hay una pausa o reanudación en camino para esta mesa */
  ocupado?: boolean;
  onAccion: AlAccionarMesa;
};

export function TarjetaMesa({ mesa, ahora, ahoraMsVivo, destacada, permisos, ocupado, onAccion }: PropsTarjetaMesa) {
  const msVivo = ahoraMsVivo ?? ahora.getTime();
  const abrible = puedeAbrirse(mesa, permisos);
  const conCuenta = cuentaDeMesa(mesa) !== null;
  const descripcionTarjeta = mesa.descripcion ?? descripcionMesa(mesa);
  const etiquetaAccesible = `${mesa.nombre}. ${descripcionTarjeta}`;

  let cronometro = '';
  let etiquetaTiempo = 'Estado';
  let montoTexto = '';
  let etiquetaMonto = 'Total';
  let pie = '';
  let textoChip: string | undefined;

  if (mesa.estado === 'INACTIVA' || mesa.estado === 'MANTENIMIENTO') {
    cronometro = mesa.estado === 'INACTIVA' ? 'Inactiva' : 'Mantenimiento';
    montoTexto = '—';
    etiquetaMonto = 'Tarifa';
  } else if (mesa.estado === 'LIBRE') {
    cronometro = 'Libre';
    const ph = mesa.precioHoraActual;
    montoTexto = ph != null ? `${formatoBs(ph)}/h` : '—';
    etiquetaMonto = 'Tarifa';
  } else if (mesa.estado === 'RESERVADA' && mesa.reserva) {
    const inicio = new Date(mesa.reserva.iniciaEn);
    etiquetaTiempo = 'Reserva';
    cronometro = formatoHora(inicio);
    etiquetaMonto = 'Personas';
    montoTexto = String(mesa.reserva.personas ?? '—');
    pie = mesa.reserva.contacto;
  } else if (mesa.partida) {
    const entrada = entradaCalculoDesdePartida(mesa.partida, ahora);
    const r = calcularCobroTiempo(entrada);
    const total = Math.max(0, r.monto + mesa.partida.consumo - (mesa.partida.descuento ?? 0));
    const segundos = segundosJugados(mesa.partida, msVivo);
    const contratados = mesa.partida.minutosContratados ?? 0;
    const enFijo = mesa.partida.modalidad !== 'LIBRE' && contratados > 0;
    if (enFijo && !r.excedeContratado) {
      const restantes = Math.max(0, contratados * 60 - segundos);
      etiquetaTiempo = 'Quedan';
      cronometro = formatoCronometro(restantes);
    } else if (enFijo && r.excedeContratado) {
      const extraSeg = Math.max(0, segundos - contratados * 60);
      etiquetaTiempo = 'Tiempo extra';
      cronometro = formatoCronometro(extraSeg);
    } else {
      etiquetaTiempo = 'Tiempo';
      cronometro = formatoCronometro(segundos);
    }
    montoTexto = formatoBs(total);
    if (mesa.estado === 'EXCEDIDA') {
      textoChip = r.minutosExcedidos > 0 ? `+${r.minutosExcedidos} MIN` : '+MIN';
    }
    if (mesa.estado === 'PAUSADA') {
      const pausaMin = Math.max(1, Math.floor(r.minutosJugados));
      pie = `En pausa · ${pausaMin} min`;
    } else if (r.proximoCambio) {
      const { minutosFaltantes, montoSiguiente } = r.proximoCambio;
      const aumento = Math.max(0, montoSiguiente - r.monto);
      if (aumento > 0) {
        pie = `+${formatoBs(aumento)} en ${minutosFaltantes} min`;
      }
    } else if (mesa.estado === 'EXCEDIDA' && r.minutosExcedidos > 0) {
      pie = `Fijo vencido · ${formatoBs(r.monto)}`;
    } else if (mesa.partida.cliente) {
      pie = mesa.partida.cliente;
    }
  } else if (mesa.cuentaAbierta) {
    cronometro = 'En uso';
    etiquetaMonto = 'Consumo';
    montoTexto = formatoBs(Math.max(0, mesa.cuentaAbierta.consumo - (mesa.cuentaAbierta.descuento ?? 0)));
    pie = 'Solo consumo';
  } else if (mesa.precioHoraActual != null) {
    cronometro = 'Libre';
    montoTexto = `${formatoBs(mesa.precioHoraActual)}/h`;
    etiquetaMonto = 'Tarifa';
  }

  if (mesa.estado === 'INACTIVA') textoChip = 'INACTIVA';
  if (mesa.estado === 'MANTENIMIENTO') textoChip = 'MANT.';

  // Un solo indicador de estado, sobre la foto: así el nombre y las cifras tienen todo el ancho
  const etiquetaFoto = textoChip ?? ETIQUETA_ESTADO[mesa.estado];

  const oscurecerFoto =
    mesa.estado === 'OCUPADA' || mesa.estado === 'EXCEDIDA' || mesa.estado === 'PAUSADA';

  const colorBola = mesa.colorInsignia || '#2a3a4a';
  const pausada = mesa.estado === 'PAUSADA';
  const mostrarPausa = mostrarControlPausa(mesa);
  const tituloTarjeta = abrible
    ? mesa.partida
      ? `Ver consumo de ${mesa.nombre}`
      : `Abrir ${mesa.nombre}`
    : descripcionTarjeta;

  const cronometroExcedido = Boolean(
    mesa.partida?.modalidad !== 'LIBRE' &&
      (mesa.partida?.minutosContratados ?? 0) > 0 &&
      mesa.estado === 'EXCEDIDA',
  );

  return (
    <article
      data-mesa={mesa.id}
      title={tituloTarjeta}
      className={[
        'tarjeta-mesa relative flex h-full flex-col overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--sup)]',
        'transition-[border-color,box-shadow] duration-150',
        destacada ? 'bg-[var(--ele)] outline outline-2 -outline-offset-1 outline-[var(--txt)]' : '',
        abrible ? 'hover:border-[var(--txt)]' : '',
        'min-[1920px]:text-lg',
      ].join(' ')}
      style={{ ['--c' as string]: colorEstado[mesa.estado] }}
    >
      <div className="relative h-[112px] min-[1920px]:h-[140px]" style={{ backgroundColor: colorBola }}>
        <Image
          src={imagenMesa(mesa)}
          alt={`Mesa ${mesa.nombre}`}
          fill
          sizes="(max-width: 480px) 100vw, (max-width: 640px) 50vw, (max-width: 1280px) 25vw, (max-width: 1920px) 20vw, 280px"
          className="object-cover"
        />
        {oscurecerFoto ? (
          <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.35)]" aria-hidden />
        ) : null}
        <div className="absolute right-2 top-2 z-[1] flex items-center gap-1.5 rounded-full bg-[rgba(0,0,0,0.72)] px-2 py-1 text-xs font-bold tracking-[0.06em] text-[var(--sobre-foto)]">
          <i className="h-2 w-2 rounded-full bg-[var(--c)] not-italic" aria-hidden />
          {etiquetaFoto}
        </div>
        {mesa.partida && permisos.abrir ? (
          <div className="absolute left-2 top-2 z-[1] flex gap-1.5">
            {mostrarPausa ? (
              <button
                type="button"
                className={CLASES_BOTON_FOTO}
                aria-label={`${pausada ? 'Reanudar' : 'Pausar'} ${mesa.nombre}`}
                disabled={ocupado}
                onClick={(e) => {
                  e.stopPropagation();
                  onAccion(pausada ? 'reanudar' : 'pausar', mesa);
                }}
              >
                <Icono nombre={pausada ? 'reanudar' : 'pausa'} tamano={14} />
                <span className="sr-only">{pausada ? 'Reanudar' : 'Pausar'}</span>
              </button>
            ) : null}
            <button
              type="button"
              className={CLASES_BOTON_FOTO}
              aria-label={`Mover ${mesa.nombre} a otra mesa`}
              title="Mover a otra mesa"
              onClick={(e) => {
                e.stopPropagation();
                onAccion('traspasar', mesa);
              }}
            >
              <Icono nombre="mover" tamano={16} />
              <span className="sr-only">Mover</span>
            </button>
          </div>
        ) : null}
        {conCuenta ? (
          <div className="absolute inset-x-2 bottom-2 z-[1] flex gap-1.5">
            {permisos.agregar ? (
              <button
                type="button"
                className={`${CLASES_BOTON_ACCION_FOTO} bg-[var(--txt)] text-[var(--bg)]`}
                aria-label={`Agregar a ${mesa.nombre}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onAccion('agregar', mesa);
                }}
              >
                <Icono nombre="mas" tamano={16} className="text-[var(--bg)]" />
                Agregar
              </button>
            ) : null}
            {permisos.cobrar ? (
              <button
                type="button"
                className={`${CLASES_BOTON_ACCION_FOTO} border border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)]`}
                aria-label={`Cobrar ${mesa.nombre}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onAccion('cobrar', mesa);
                }}
              >
                <Icono nombre="cobrar" tamano={16} accentuar />
                Cobrar
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div
        className={[
          'flex min-w-0 flex-1 flex-col gap-1 px-3 py-1.5',
          conCuenta ? 'cursor-pointer' : '',
        ].join(' ')}
        onClick={() => {
          if (conCuenta) onAccion('agregar', mesa);
        }}
        onKeyDown={(e) => {
          if (conCuenta && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onAccion('agregar', mesa);
          }
        }}
        role={conCuenta ? 'button' : undefined}
        tabIndex={conCuenta ? 0 : undefined}
        aria-label={conCuenta ? `Ver detalle de ${etiquetaAccesible}` : undefined}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Insignia numero={numeroInsignia(mesa)} color={colorBola} />
          <h2 className="titulo-md min-w-0 flex-1 truncate" title={mesa.nombre}>
            {mesa.nombre}
          </h2>
        </div>
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 border-t border-[var(--lin)] pt-1">
          <div className="min-w-0">
            <dt className="text-xs text-[var(--sec)]">{etiquetaTiempo}</dt>
            <dd
              className={[
                'cifras-md truncate tabular-nums',
                mesa.estado === 'LIBRE' || mesa.estado === 'PAUSADA'
                  ? 'text-[var(--sec)]'
                  : cronometroExcedido
                    ? 'texto-acento'
                    : '',
              ].join(' ')}
            >
              {cronometro}
            </dd>
          </div>
          <div className="min-w-0 text-right">
            <dt className="text-xs text-[var(--sec)]">{etiquetaMonto}</dt>
            <dd>
              <MontoVivo texto={montoTexto} destacar={mesa.estado === 'EXCEDIDA'} apagado={mesa.estado === 'LIBRE'} />
            </dd>
          </div>
        </dl>
        {pie ? (
          <p
            title={pie}
            className={[
              'truncate text-sm',
              mesa.estado === 'EXCEDIDA' ? 'texto-acento' : mesa.estado === 'PAUSADA' ? 'text-[var(--pausada)]' : 'text-[var(--sec)]',
            ].join(' ')}
          >
            {pie}
          </p>
        ) : null}
      </div>
      {abrible ? (
        <button
          type="button"
          className="absolute inset-0 z-[2] cursor-pointer rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)]"
          aria-label={`Abrir ${etiquetaAccesible}`}
          onClick={() => onAccion('abrir', mesa)}
        />
      ) : null}
    </article>
  );
}

function MontoVivo({
  texto,
  destacar,
  apagado,
}: {
  texto: string;
  destacar?: boolean;
  apagado?: boolean;
}) {
  const prev = useRef(texto);
  const [destello, setDestello] = useState(false);
  useEffect(() => {
    if (prev.current !== texto) {
      prev.current = texto;
      setDestello(true);
      const id = window.setTimeout(() => setDestello(false), 450);
      return () => window.clearTimeout(id);
    }
  }, [texto]);
  return (
    <span
      className={[
        'cifras-md whitespace-nowrap tabular-nums',
        destacar ? 'texto-acento' : apagado ? 'text-[var(--sec)]' : '',
        destello ? 'monto-destello' : '',
      ].join(' ')}
      aria-live="polite"
    >
      {texto}
    </span>
  );
}