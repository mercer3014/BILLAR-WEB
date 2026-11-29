'use client';

import { formatoHora } from '@/utils/fecha';
import Image from 'next/image';
import { calcularCobroTiempo, type MesaSalon } from '@taco/shared';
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

type PropsTarjetaMesa = {
  mesa: MesaSalon;
  ahora: Date;
  destacada?: boolean;
};

export function TarjetaMesa({ mesa, ahora, destacada }: PropsTarjetaMesa) {
  const estadoUi = estadoMesaUi(mesa.estado);
  let cronometro = '— : —';
  let montoTexto = '';
  let pie = '';
  let textoChip: string | undefined;

  if (mesa.estado === 'LIBRE') {
    const ph = mesa.precioHoraActual;
    montoTexto = ph != null ? `${formatoBs(ph)}/h` : '—';
    pie = mesa.tipo.cobraTiempo ? 'Toca para abrir' : 'Toca para cobrar';
  } else if (mesa.estado === 'RESERVADA' && mesa.reserva) {
    const inicio = new Date(mesa.reserva.iniciaEn);
    cronometro = formatoHora(inicio);
    montoTexto = mesa.reserva.contacto;
    pie = `${mesa.reserva.personas ?? '—'} pers.`;
  } else if (mesa.partida) {
    const entrada = entradaCalculoDesdePartida(mesa.partida, ahora);
    const r = calcularCobroTiempo(entrada);
    const total = r.monto + mesa.partida.consumo;
    const segundos = r.minutosJugados * 60;
    cronometro = formatoCronometro(segundos);
    montoTexto = formatoBs(total);
    if (mesa.estado === 'EXCEDIDA') {
      textoChip = r.minutosExcedidos > 0 ? `+${r.minutosExcedidos} MIN` : '+MIN';
    }
    if (r.proximoCambio) {
      const { minutosFaltantes, montoSiguiente } = r.proximoCambio;
      pie = `Tiempo ${formatoBs(r.monto)} · en ${minutosFaltantes} min pasa a Bs ${montoSiguiente.toFixed(2).replace('.', ',')}`;
    } else if (mesa.partida.cliente) {
      pie = mesa.partida.cliente;
    } else {
      pie = `Tiempo ${formatoBs(r.monto)} · consumo ${formatoBs(mesa.partida.consumo)}`;
    }
  } else if (mesa.precioHoraActual != null) {
    montoTexto = `${formatoBs(mesa.precioHoraActual)}/h`;
  }

  const enVivo =
    mesa.partida !== null &&
    (mesa.estado === 'OCUPADA' || mesa.estado === 'EXCEDIDA' || mesa.estado === 'PAUSADA');

  const oscurecerFoto =
    mesa.estado === 'OCUPADA' || mesa.estado === 'EXCEDIDA' || mesa.estado === 'PAUSADA';

  const colorBola = mesa.colorInsignia || '#2a3a4a';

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
      <div className="relative h-[112px] min-[1920px]:h-[140px]" style={{ backgroundColor: colorBola }}>
        <Image
          src={imagenMesa(mesa)}
          alt={`Mesa ${mesa.nombre}`}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1280px) 25vw, (max-width: 1920px) 20vw, 280px"
          className="object-cover"
        />
        {oscurecerFoto ? (
          <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.35)]" aria-hidden />
        ) : null}
        {enVivo ? (
          <div
            className="absolute right-2.5 top-2.5 z-[1] flex items-center gap-1.5 bg-[rgba(0,0,0,0.7)] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em]"
            style={{ color: 'var(--c)' }}
          >
            <i className="h-[7px] w-[7px] rounded-full bg-[var(--c)] not-italic" />
            EN VIVO
          </div>
        ) : null}
        {mesa.estado === 'OCUPADA' && enVivo ? (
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
          <Insignia numero={numeroInsignia(mesa)} color={colorBola} />
          <h2 className="titulo-md min-w-0 flex-1 truncate">{mesa.nombre}</h2>
          <Chip estado={estadoUi} texto={textoChip} />
        </div>
        <p className="text-sm text-[var(--sec)]">{mesa.descripcion ?? descripcionMesa(mesa)}</p>
        <div className="h-px bg-[var(--lin)]" />
        <div className="fila-cifras-mesa">
          <span
            className={[
              'cifra-cronometro cifras-xl min-[1920px]:text-3xl',
              mesa.estado === 'LIBRE' || mesa.estado === 'RESERVADA' || mesa.estado === 'PAUSADA'
                ? 'text-[var(--sec)]'
                : '',
            ].join(' ')}
          >
            {cronometro}
          </span>
          <span
            className={[
              'cifra-monto cifras-lg min-[1920px]:text-2xl',
              mesa.estado === 'EXCEDIDA' ? 'texto-acento' : mesa.estado === 'LIBRE' ? 'text-[var(--sec)]' : '',
            ].join(' ')}
          >
            {montoTexto}
          </span>
        </div>
        <p
          className={[
            'text-sm',
            mesa.estado === 'EXCEDIDA' ? 'texto-acento' : mesa.estado === 'PAUSADA' ? 'text-[var(--pausada)]' : 'text-[var(--sec)]',
          ].join(' ')}
        >
          {pie}
        </p>
      </div>
    </article>
  );
}