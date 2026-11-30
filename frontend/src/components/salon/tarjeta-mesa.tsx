'use client';

import { formatoHora } from '@/utils/fecha';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { calcularCobroTiempo, type MesaSalon } from '@taco/shared';
import { cuentaDeMesa, puedeAbrirse, type AlAccionarMesa, type PermisosMesa } from '@/components/salon/acciones-mesa';
import { Chip } from '@/components/ui/chip';
import { Insignia } from '@/components/ui/insignia';
import { Icono } from '@/components/ui/icono';
import { formatoBs, formatoCronometro } from '@/utils/formato';
import {
  descripcionMesa,
  entradaCalculoDesdePartida,
  estadoMesaUi,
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
  'flex h-9 min-w-9 items-center justify-center border border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)]',
  'transition-[color,background-color,border-color,transform] duration-150 hover:border-[var(--txt)] hover:bg-[var(--ele)]',
  'active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50',
].join(' ');

const CLASES_BOTON_ACCION_FOTO =
  'flex h-9 min-h-9 flex-1 items-center justify-center gap-1.5 text-[13px] font-bold';

const ESTADOS_CHIP = new Set<MesaSalon['estado']>([
  'EXCEDIDA',
  'PAUSADA',
  'RESERVADA',
  'INACTIVA',
  'MANTENIMIENTO',
]);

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
  const estadoUi = estadoMesaUi(mesa.estado);
  const abrible = puedeAbrirse(mesa, permisos);
  const conCuenta = cuentaDeMesa(mesa) !== null;
  const descripcionTarjeta = mesa.descripcion ?? descripcionMesa(mesa);
  const etiquetaAccesible = `${mesa.nombre}. ${descripcionTarjeta}`;

  let cronometro = '';
  let montoTexto = '';
  let pie = '';
  let textoChip: string | undefined;

  if (mesa.estado === 'LIBRE') {
    cronometro = 'Libre';
    const ph = mesa.precioHoraActual;
    montoTexto = ph != null ? `${formatoBs(ph)}/h` : '—';
  } else if (mesa.estado === 'RESERVADA' && mesa.reserva) {
    const inicio = new Date(mesa.reserva.iniciaEn);
    cronometro = formatoHora(inicio);
    montoTexto = mesa.reserva.contacto;
    pie = `${mesa.reserva.personas ?? '—'} pers.`;
  } else if (mesa.partida) {
    const entrada = entradaCalculoDesdePartida(mesa.partida, ahora);
    const r = calcularCobroTiempo(entrada);
    const total = Math.max(0, r.monto + mesa.partida.consumo - (mesa.partida.descuento ?? 0));
    const segundos = segundosJugados(mesa.partida, msVivo);
    const contratados = mesa.partida.minutosContratados ?? 0;
    const enFijo = mesa.partida.modalidad !== 'LIBRE' && contratados > 0;
    if (enFijo && !r.excedeContratado) {
      const restantes = Math.max(0, contratados * 60 - segundos);
      cronometro = `Quedan ${formatoCronometro(restantes)}`;
    } else if (enFijo && r.excedeContratado) {
      const extraSeg = Math.max(0, segundos - contratados * 60);
      cronometro = `Extra ${formatoCronometro(extraSeg)}`;
    } else {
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
    montoTexto = formatoBs(Math.max(0, mesa.cuentaAbierta.consumo - (mesa.cuentaAbierta.descuento ?? 0)));
    pie = 'Solo consumo';
  } else if (mesa.precioHoraActual != null) {
    cronometro = 'Libre';
    montoTexto = `${formatoBs(mesa.precioHoraActual)}/h`;
  }

  if (mesa.estado === 'INACTIVA') textoChip = 'INACTIVA';
  if (mesa.estado === 'MANTENIMIENTO') textoChip = 'MANT.';

  const mostrarChip = ESTADOS_CHIP.has(mesa.estado) || Boolean(textoChip);

  const enUso =
    mesa.partida !== null &&
    (mesa.estado === 'OCUPADA' || mesa.estado === 'EXCEDIDA' || mesa.estado === 'PAUSADA');

  const etiquetaFoto = mesa.estado === 'PAUSADA' ? 'EN PAUSA' : 'EN USO';

  const oscurecerFoto =
    mesa.estado === 'OCUPADA' || mesa.estado === 'EXCEDIDA' || mesa.estado === 'PAUSADA';

  const colorBola = mesa.colorInsignia || '#2a3a4a';
  const pausada = mesa.estado === 'PAUSADA';
  let avanceBloque = 0;
  if (mesa.partida && mesa.estado !== 'LIBRE' && mesa.estado !== 'RESERVADA') {
    const bloque = mesa.partida.tarifaAplicada.minutosBloque || 15;
    const segundos = segundosJugados(mesa.partida, msVivo);
    const minutosReales = segundos / 60;
    avanceBloque = bloque > 0 ? Math.min(1, (minutosReales % bloque) / bloque) : 0;
  }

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
        'tarjeta-mesa relative flex h-full flex-col overflow-hidden rounded-[var(--radio-chico)] border border-[var(--lin)] bg-[var(--sup)]',
        'transition-[border-color,box-shadow] duration-150',
        destacada ? 'bg-[var(--ele)] outline outline-2 -outline-offset-1 outline-[var(--txt)]' : '',
        abrible ? 'hover:border-[var(--txt)]' : '',
        'min-[1920px]:text-lg',
      ].join(' ')}
      style={{ ['--c' as string]: colorEstado[mesa.estado] }}
    >
      <div className="franja-estado h-1.5 bg-[var(--c)]" />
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
        {enUso ? (
          <div
            className="absolute right-2.5 top-2.5 z-[1] flex items-center gap-1.5 bg-[rgba(0,0,0,0.7)] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em]"
            style={{ color: 'var(--c)' }}
          >
            <i className="h-[7px] w-[7px] rounded-full bg-[var(--c)] not-italic" aria-hidden />
            {etiquetaFoto}
          </div>
        ) : null}
        {mesa.partida && permisos.abrir ? (
          <div className="absolute left-2 top-2 z-[1] flex gap-1.5">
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
          'flex flex-1 flex-col gap-1 px-3 py-2',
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
        <div className="flex items-center gap-2">
          <Insignia numero={numeroInsignia(mesa)} color={colorBola} />
          <h2 className="titulo-md min-w-0 flex-1 truncate">{mesa.nombre}</h2>
          {mostrarChip ? <Chip estado={estadoUi} texto={textoChip} /> : null}
        </div>
        {mesa.partida && mesa.estado !== 'LIBRE' && mesa.estado !== 'RESERVADA' ? (
          <div className="h-1 overflow-hidden bg-[var(--ele)]" aria-hidden>
            <div
              className="barra-bloque-tiempo h-full bg-[var(--txt)]"
              style={{ width: `${Math.round(avanceBloque * 100)}%` }}
            />
          </div>
        ) : (
          <div className="h-1 bg-[var(--ele)]" aria-hidden />
        )}
        <div className="fila-cifras-mesa">
          <span
            className={[
              'cifra-cronometro cifras-md',
              mesa.estado === 'LIBRE' || mesa.estado === 'RESERVADA' || mesa.estado === 'PAUSADA'
                ? 'text-[var(--sec)]'
                : cronometroExcedido
                  ? 'texto-acento'
                  : '',
            ].join(' ')}
          >
            {cronometro}
          </span>
          <MontoVivo
            texto={montoTexto}
            destacar={mesa.estado === 'EXCEDIDA'}
            apagado={mesa.estado === 'LIBRE'}
          />
        </div>
        <p
          className={[
            'min-h-[1.25rem] truncate text-sm',
            !pie ? 'invisible' : '',
            mesa.estado === 'EXCEDIDA' ? 'texto-acento' : mesa.estado === 'PAUSADA' ? 'text-[var(--pausada)]' : 'text-[var(--sec)]',
          ].join(' ')}
        >
          {pie || '\u00a0'}
        </p>
      </div>
      {abrible ? (
        <button
          type="button"
          className="absolute inset-0 z-[2] cursor-pointer rounded-[var(--radio-chico)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)]"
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
        'cifra-monto cifras-md',
        destacar ? 'texto-acento' : apagado ? 'text-[var(--sec)]' : '',
        destello ? 'monto-destello' : '',
      ].join(' ')}
      aria-live="polite"
    >
      {texto}
    </span>
  );
}