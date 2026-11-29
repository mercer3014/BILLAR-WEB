'use client';

import Image from 'next/image';
import { calcularCobroTiempo } from '@taco/shared';
import { Chip } from '@/components/ui/chip';
import { Insignia } from '@/components/ui/insignia';
import { Icono } from '@/components/ui/icono';
import { formatoBs, formatoCronometro } from '@/utils/formato';
import {
  entradaCalculoDesdeMesa,
  tarifaEjemploNoche,
  tarifaVip,
  type MesaEjemplo,
} from '@/mocks/salon.mock';

const colorEstado: Record<MesaEjemplo['estado'], string> = {
  libre: 'var(--libre)',
  ocupada: 'var(--ocupada)',
  excedida: 'var(--excedida)',
  pausada: 'var(--pausada)',
  reservada: 'var(--reservada)',
};

type PropsTarjetaMesa = {
  mesa: MesaEjemplo;
  ahora: Date;
  montajeMs: number;
  destacada?: boolean;
};

export function TarjetaMesa({ mesa, ahora, montajeMs, destacada }: PropsTarjetaMesa) {
  const entrada = entradaCalculoDesdeMesa(mesa, ahora, montajeMs);
  let cronometro = '— : —';
  let montoTexto = '';
  let pie = '';

  if (mesa.estado === 'libre') {
    const tarifa = mesa.nombre === 'Snooker' ? { ...tarifaEjemploNoche, franjas: [{ ...tarifaEjemploNoche.franjas[0]!, precioHora: 25 }] } : tarifaEjemploNoche;
    const ph = tarifa.franjas[0]?.precioHora ?? 20;
    montoTexto = `${formatoBs(ph)}/h`;
    pie = 'Toca para abrir';
  } else if (mesa.estado === 'reservada') {
    cronometro = mesa.reservaHora ?? '—';
    montoTexto = mesa.reservaCliente ?? '';
    pie = mesa.textoSecundario ?? '';
  } else if (entrada) {
    const r = calcularCobroTiempo(entrada);
    const segundos = Math.floor((ahora.getTime() - entrada.inicio.getTime()) / 1000);
    const segundosPausa = mesa.pausaActiva ? 8 * 60 : 0;
    cronometro = formatoCronometro(Math.max(0, segundos - segundosPausa));
    montoTexto = formatoBs(r.monto);
    if (mesa.textoSecundario) {
      pie = mesa.textoSecundario;
    } else if (r.proximoCambio) {
      const { minutosFaltantes, montoSiguiente } = r.proximoCambio;
      pie = `Tiempo ${formatoBs(r.monto)} · en ${minutosFaltantes} min pasa a Bs ${montoSiguiente.toFixed(2).replace('.', ',')}`;
    } else if (mesa.estado === 'excedida') {
      pie = mesa.textoSecundario ?? `Tiempo ${formatoBs(r.monto)}`;
    } else {
      pie = `Tiempo ${formatoBs(r.monto)}`;
    }
  } else {
    const tarifa = mesa.nombre === 'VIP' ? tarifaVip : tarifaEjemploNoche;
    montoTexto = `${formatoBs(tarifa.franjas[0]?.precioHora ?? 20)}/h`;
  }

  const oscurecerFoto =
    mesa.estado === 'ocupada' || mesa.estado === 'excedida' || mesa.estado === 'pausada';

  return (
    <article
      className={[
        'tarjeta-mesa relative flex flex-col overflow-hidden rounded-[var(--radio-chico)] border border-[var(--lin)] bg-[var(--sup)]',
        destacada ? 'bg-[var(--ele)] outline outline-2 -outline-offset-1 outline-[var(--txt)]' : '',
        'min-[1920px]:text-lg',
      ].join(' ')}
      style={{ ['--c' as string]: colorEstado[mesa.estado] }}
    >
      <div className="franja-estado h-1.5 bg-[var(--c)]" />
      <div
        className="relative h-[112px] min-[1920px]:h-[140px]"
        style={{ backgroundColor: mesa.fotoRespaldo }}
      >
        <Image
          src={mesa.imagen}
          alt={`Mesa ${mesa.nombre}`}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1280px) 25vw, (max-width: 1920px) 20vw, 280px"
          className="object-cover"
        />
        {oscurecerFoto ? (
          <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.35)]" aria-hidden />
        ) : null}
        {mesa.enVivo ? (
          <div
            className="absolute right-2.5 top-2.5 z-[1] flex items-center gap-1.5 bg-[rgba(0,0,0,0.7)] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em]"
            style={{ color: 'var(--c)' }}
          >
            <i className="h-[7px] w-[7px] rounded-full bg-[var(--c)] not-italic" />
            EN VIVO
          </div>
        ) : null}
        {mesa.estado === 'ocupada' && mesa.enVivo ? (
          <div className="absolute inset-x-2 bottom-2 z-[1] flex gap-1.5">
            <button
              type="button"
              className="flex h-[34px] min-h-[34px] flex-1 items-center justify-center gap-1.5 bg-[var(--txt)] text-[13px] font-bold text-[var(--bg)]"
            >
              <Icono nombre="mas" tamano={16} className="text-[var(--bg)]" />
              Agregar
            </button>
            <button
              type="button"
              className="flex h-[34px] min-h-[34px] flex-1 items-center justify-center gap-1.5 border border-[var(--linf)] bg-[var(--bg)] text-[13px] font-bold text-[var(--txt)]"
            >
              <Icono nombre="cobrar" tamano={16} accentuar />
              Cobrar
            </button>
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5 px-3 py-2.5 min-[1920px]:gap-2 min-[1920px]:px-4 min-[1920px]:py-3">
        <div className="flex items-center gap-2">
          <Insignia numero={mesa.numero} color={mesa.colorBola} cue={mesa.cue} />
          <h2 className="titulo-md min-w-0 flex-1 truncate">{mesa.nombre}</h2>
          <Chip estado={mesa.estado} texto={mesa.textoChip} />
        </div>
        <p className="text-sm text-[var(--sec)]">{mesa.descripcion}</p>
        <div className="h-px bg-[var(--lin)]" />
        <div className="fila-cifras-mesa">
          <span
            className={[
              'cifra-cronometro cifras-xl min-[1920px]:text-3xl',
              mesa.estado === 'libre' || mesa.estado === 'reservada' || mesa.estado === 'pausada'
                ? 'text-[var(--sec)]'
                : '',
            ].join(' ')}
          >
            {cronometro}
          </span>
          <span
            className={[
              'cifra-monto cifras-lg min-[1920px]:text-2xl',
              mesa.estado === 'excedida' ? 'texto-acento' : mesa.estado === 'libre' ? 'text-[var(--sec)]' : '',
            ].join(' ')}
          >
            {montoTexto}
          </span>
        </div>
        <p
          className={[
            'text-sm',
            mesa.estado === 'excedida' ? 'texto-acento' : mesa.estado === 'pausada' ? 'text-[var(--pausada)]' : 'text-[var(--sec)]',
          ].join(' ')}
        >
          {pie}
        </p>
      </div>
    </article>
  );
}