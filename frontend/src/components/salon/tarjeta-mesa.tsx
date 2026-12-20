'use client';

import { formatoHora } from '@/utils/fecha';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { type MesaSalon } from '@taco/shared';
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
  cobroDePartida,
  descripcionMesa,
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

const bordeEstado: Record<MesaSalon['estado'], string> = {
  LIBRE: 'border-[var(--linf)]/55 hover:border-[var(--txt)]',
  OCUPADA: 'border-[var(--ocupada)]/75 hover:border-[var(--ocupada)]',
  EXCEDIDA: 'border-[var(--excedida)] hover:border-[var(--excedida)]',
  PAUSADA: 'border-[var(--pausada)]/75 hover:border-[var(--pausada)]',
  RESERVADA: 'border-[var(--reservada)]/75 hover:border-[var(--reservada)]',
  INACTIVA: 'border-[var(--linf)]/45',
  MANTENIMIENTO: 'border-[var(--linf)]/45',
};

const CLASES_BOTON_ICONO = [
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[var(--linf)] bg-[var(--ele)] text-[var(--txt)]',
  'hover:border-[var(--txt)] hover:bg-[var(--sup)] disabled:cursor-not-allowed disabled:opacity-50',
  '[@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11',
].join(' ');

const CLASES_BOTON_ACCION =
  'flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-sm px-2 text-sm font-semibold [@media(pointer:coarse)]:h-11';

const ETIQUETA_ESTADO: Record<MesaSalon['estado'], string> = {
  LIBRE: 'LIBRE',
  OCUPADA: 'EN USO',
  EXCEDIDA: 'EXCEDIDA',
  PAUSADA: 'PAUSA',
  RESERVADA: 'RESERVA',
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

/** Lámpara colgante de billar: apagada cuando está libre, se pre-enciende al pasar el cursor y se ilumina en uso. */
function LamparaMesa({
  encendida,
  colorLuz,
  preEncenderAlHover,
}: {
  encendida: boolean;
  colorLuz: string;
  preEncenderAlHover: boolean;
}) {
  return (
    <div className="pointer-events-none relative flex flex-col items-center" aria-hidden>
      <svg width="38" height="22" viewBox="0 0 38 22" fill="none" className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
        {/* Cable desde el techo */}
        <line x1="19" y1="0" x2="19" y2="5" stroke="#1a1a18" strokeWidth="2" />
        {/* Pantalla de la lámpara */}
        <path
          d="M12 5H26L33 13H5L12 5Z"
          fill={encendida ? '#262623' : '#181816'}
          stroke={encendida ? '#6e6c65' : '#3d3d39'}
          strokeWidth="1"
        />
        {/* Halo sólido suave proyectado hacia la mesa */}
        <polygon
          points="7,13 31,13 37,22 1,22"
          fill={encendida ? colorLuz : 'var(--neon)'}
          className={[
            'motion-safe:transition-opacity motion-safe:duration-200',
            encendida ? 'opacity-30' : preEncenderAlHover ? 'opacity-0 group-hover:opacity-20' : 'opacity-0',
          ].join(' ')}
        />
        {/* Bombillo */}
        <ellipse
          cx="19"
          cy="13.5"
          rx="4.2"
          ry="2"
          fill={encendida ? colorLuz : '#6e6c65'}
          className={[
            'motion-safe:transition-[opacity,fill] motion-safe:duration-200',
            encendida
              ? 'opacity-100'
              : preEncenderAlHover
                ? 'opacity-45 group-hover:fill-[var(--neon)] group-hover:opacity-100'
                : 'opacity-40',
          ].join(' ')}
        />
      </svg>
    </div>
  );
}

export function TarjetaMesa({ mesa, ahora, ahoraMsVivo, destacada, permisos, ocupado, onAccion }: PropsTarjetaMesa) {
  const msVivo = ahoraMsVivo ?? ahora.getTime();
  const abrible = puedeAbrirse(mesa, permisos);
  const conCuenta = cuentaDeMesa(mesa) !== null;
  const descripcionTarjeta = mesa.descripcion ?? descripcionMesa(mesa);
  const etiquetaAccesible = `${mesa.nombre}. ${descripcionTarjeta}`;

  let textoIzquierda = '';
  let textoDerecha = '';
  let montoEsDato = false;
  let pie = '';
  let textoChip: string | undefined;

  if (mesa.estado === 'INACTIVA' || mesa.estado === 'MANTENIMIENTO') {
    textoIzquierda = mesa.estado === 'INACTIVA' ? 'Inactiva' : 'Mantenimiento';
    textoDerecha = '—';
  } else if (mesa.estado === 'LIBRE') {
    const ph = mesa.precioHoraActual;
    textoIzquierda = ph != null ? `${formatoBs(ph)}/h` : 'Solo consumo';
    textoDerecha = abrible ? 'Abrir' : '—';
  } else if (mesa.estado === 'RESERVADA' && mesa.reserva) {
    const inicio = new Date(mesa.reserva.iniciaEn);
    textoIzquierda = `${formatoHora(inicio)} · ${mesa.reserva.contacto}`;
    textoDerecha = mesa.reserva.personas != null ? `${mesa.reserva.personas} pers.` : '—';
  } else if (mesa.partida) {
    const r = cobroDePartida(mesa.partida, ahora);
    const total = Math.max(0, r.monto + mesa.partida.consumo - (mesa.partida.descuento ?? 0));
    const segundos = segundosJugados(mesa.partida, msVivo);
    const contratados = mesa.partida.minutosContratados ?? 0;
    const enFijo = mesa.partida.modalidad !== 'LIBRE' && contratados > 0;
    if (enFijo && !r.excedeContratado) {
      const restantes = Math.max(0, contratados * 60 - segundos);
      textoIzquierda = `-${formatoCronometro(restantes)}`;
    } else if (enFijo && r.excedeContratado) {
      const extraSeg = Math.max(0, segundos - contratados * 60);
      textoIzquierda = `+${formatoCronometro(extraSeg)}`;
    } else {
      textoIzquierda = formatoCronometro(segundos);
    }
    textoDerecha = formatoBs(total);
    montoEsDato = true;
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
    textoIzquierda = 'Solo consumo';
    textoDerecha = formatoBs(Math.max(0, mesa.cuentaAbierta.consumo - (mesa.cuentaAbierta.descuento ?? 0)));
    montoEsDato = true;
  } else if (mesa.precioHoraActual != null) {
    textoIzquierda = `${formatoBs(mesa.precioHoraActual)}/h`;
    textoDerecha = abrible ? 'Abrir' : '—';
  }

  if (mesa.estado === 'INACTIVA') textoChip = 'INACTIVA';
  if (mesa.estado === 'MANTENIMIENTO') textoChip = 'MANT.';

  const etiquetaFoto = textoChip ?? ETIQUETA_ESTADO[mesa.estado];
  const colorBola = mesa.colorInsignia || '#2a3a4a';
  const pausada = mesa.estado === 'PAUSADA';
  const mostrarPausa = mostrarControlPausa(mesa);
  const enUso = mesa.estado === 'OCUPADA' || mesa.estado === 'EXCEDIDA';
  const lamparaEncendida = enUso || mesa.estado === 'PAUSADA' || mesa.estado === 'RESERVADA';
  const colorLuz =
    mesa.estado === 'PAUSADA'
      ? 'var(--pausada)'
      : mesa.estado === 'RESERVADA'
        ? 'var(--reservada)'
        : 'var(--neon)';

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

  const claseBrilloFoto =
    mesa.estado === 'INACTIVA' || mesa.estado === 'MANTENIMIENTO'
      ? 'brightness-[0.55] grayscale-[0.4]'
      : enUso
        ? 'brightness-100'
        : abrible
          ? 'brightness-[0.78] group-hover:brightness-95'
          : 'brightness-[0.82]';

  return (
    <article
      data-mesa={mesa.id}
      title={tituloTarjeta}
      className={[
        'tarjeta-mesa group relative flex h-full flex-col overflow-hidden rounded-md border bg-[var(--sup)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]',
        bordeEstado[mesa.estado],
        destacada ? 'bg-[var(--ele)] outline outline-2 -outline-offset-1 outline-[var(--txt)]' : '',
        'min-[1920px]:text-lg',
      ].join(' ')}
      style={{ ['--c' as string]: colorEstado[mesa.estado] }}
    >
      {/* Foto limpia de la mesa: nombre a la izquierda, lámpara al centro y estado a la derecha */}
      <div className="relative h-[108px] overflow-hidden min-[1920px]:h-[132px]" style={{ backgroundColor: colorBola }}>
        <Image
          src={imagenMesa(mesa)}
          alt={`Mesa ${mesa.nombre}`}
          fill
          loading="lazy"
          sizes="(max-width: 480px) 100vw, (max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
          className={`object-cover motion-safe:transition-[filter] motion-safe:duration-200 ${claseBrilloFoto}`}
        />

        {/* Bola + nombre arriba a la izquierda */}
        <div className="absolute left-2 top-2 z-[1] flex max-w-[calc(50%-28px)] items-center gap-1.5 rounded-sm bg-[rgba(16,16,15,0.82)] px-2 py-1 text-[var(--sobre-foto)]">
          <Insignia numero={numeroInsignia(mesa)} color={colorBola} />
          <h2 className="truncate text-sm font-bold leading-tight" title={mesa.nombre}>
            {mesa.nombre}
          </h2>
        </div>

        {/* Lamparita colgante al centro superior */}
        <div className="absolute left-1/2 top-0 z-[1] -translate-x-1/2">
          <LamparaMesa
            encendida={lamparaEncendida}
            colorLuz={colorLuz}
            preEncenderAlHover={abrible && mesa.estado === 'LIBRE'}
          />
        </div>

        {/* Estado arriba a la derecha */}
        <div className="absolute right-2 top-2 z-[1] flex items-center gap-1.5 rounded-full bg-[rgba(16,16,15,0.82)] px-2 py-1 text-[11px] font-bold tracking-[0.06em] text-[var(--sobre-foto)]">
          <i className="h-2 w-2 rounded-full bg-[var(--c)] not-italic" aria-hidden />
          {etiquetaFoto}
        </div>
      </div>

      {/* Pie compacto: 1 sola fila de datos + (si está en uso) 1 sola fila con los botones */}
      <div
        className={[
          'flex min-w-0 flex-1 flex-col justify-between gap-2 px-3 py-2',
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
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-baseline justify-between gap-2">
            <span
              className={[
                'truncate tabular-nums',
                mesa.partida
                  ? 'cifras-md font-semibold'
                  : 'text-sm text-[var(--sec)]',
                mesa.estado === 'PAUSADA'
                  ? 'text-[var(--pausada)]'
                  : cronometroExcedido
                    ? 'texto-acento'
                    : '',
              ].join(' ')}
            >
              {textoIzquierda}
            </span>

            {montoEsDato ? (
              <MontoVivo
                texto={textoDerecha}
                destacar={mesa.estado === 'EXCEDIDA'}
                apagado={false}
              />
            ) : (
              <span
                className={[
                  'shrink-0 whitespace-nowrap text-xs font-semibold',
                  abrible && mesa.estado === 'LIBRE'
                    ? 'text-[var(--sec)] motion-safe:transition-colors group-hover:text-[var(--neon)]'
                    : 'text-[var(--sec)]',
                ].join(' ')}
              >
                {textoDerecha}
              </span>
            )}
          </div>

          {pie ? (
            <p
              title={pie}
              className={[
                'truncate text-xs leading-tight',
                mesa.estado === 'EXCEDIDA'
                  ? 'texto-acento'
                  : mesa.estado === 'PAUSADA'
                    ? 'text-[var(--pausada)]'
                    : 'text-[var(--sec)]',
              ].join(' ')}
            >
              {pie}
            </p>
          ) : null}
        </div>

        {conCuenta ? (
          <div className="flex items-center gap-1.5">
            {mesa.partida && permisos.abrir ? (
              <>
                {mostrarPausa ? (
                  <button
                    type="button"
                    className={CLASES_BOTON_ICONO}
                    aria-label={`${pausada ? 'Reanudar' : 'Pausar'} ${mesa.nombre}`}
                    title={pausada ? 'Reanudar' : 'Pausar'}
                    disabled={ocupado}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAccion(pausada ? 'reanudar' : 'pausar', mesa);
                    }}
                  >
                    <Icono nombre={pausada ? 'reanudar' : 'pausa'} tamano={15} />
                    <span className="sr-only">{pausada ? 'Reanudar' : 'Pausar'}</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  className={CLASES_BOTON_ICONO}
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
              </>
            ) : null}
            {permisos.agregar ? (
              <button
                type="button"
                className={`${CLASES_BOTON_ACCION} bg-[var(--txt)] text-[var(--bg)] hover:opacity-90`}
                aria-label={`Agregar a ${mesa.nombre}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onAccion('agregar', mesa);
                }}
              >
                <Icono nombre="mas" tamano={15} className="text-[var(--bg)]" />
                Agregar
              </button>
            ) : null}
            {permisos.cobrar ? (
              <button
                type="button"
                className={`${CLASES_BOTON_ACCION} border border-[var(--linf)] bg-[var(--ele)] text-[var(--txt)] hover:border-[var(--txt)]`}
                aria-label={`Cobrar ${mesa.nombre}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onAccion('cobrar', mesa);
                }}
              >
                <Icono nombre="cobrar" tamano={15} accentuar />
                Cobrar
              </button>
            ) : null}
          </div>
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
        'cifras-md shrink-0 whitespace-nowrap font-bold tabular-nums',
        destacar ? 'texto-acento' : apagado ? 'text-[var(--sec)]' : '',
        destello ? 'monto-destello' : '',
      ].join(' ')}
      aria-live="polite"
    >
      {texto}
    </span>
  );
}
