'use client';

import Image from 'next/image';
import { calcularCobroTiempo, type MesaSalon } from '@taco/shared';
import { Icono } from '@/components/ui/icono';
import { Insignia } from '@/components/ui/insignia';
import { mostrarControlPausa } from '@/components/salon/acciones-mesa';
import { BloqueDetalleTiempo } from '@/components/salon/bloque-detalle-tiempo';
import { useAhoraServidor } from '@/hooks/use-ahora-servidor';
import { useRelojVivo } from '@/hooks/use-reloj-vivo';
import {
  descripcionMesa,
  entradaCalculoDesdePartida,
  imagenMesa,
  numeroInsignia,
  segundosJugados,
} from '@/utils/salon-vista';
import { formatoBs, formatoCronometro, formatoDuracion } from '@/utils/formato';

type Props = {
  mesa: MesaSalon;
  desfaseMs: number;
  puedeAbrir: boolean;
  ocupado: boolean;
  onTraspasar: () => void;
  onPausar: () => void;
  onExtender: () => void;
  onDividir?: () => void;
  dividirDeshabilitado?: boolean;
  motivoSinDividir?: string;
};

export function PanelEstadoMesa({
  mesa,
  desfaseMs,
  puedeAbrir,
  ocupado,
  onTraspasar,
  onPausar,
  onExtender,
  onDividir,
  dividirDeshabilitado = true,
  motivoSinDividir,
}: Props) {
  const partida = mesa.partida;
  const ahora = useAhoraServidor(partida, desfaseMs);
  const msVivo = useRelojVivo(desfaseMs, Boolean(partida));
  const pausada = mesa.estado === 'PAUSADA';
  const mostrarPausa = mostrarControlPausa(mesa);

  let cronometro = '—';
  let cronometroAcento = false;
  let avance = 0;
  let regla = '';
  let aviso = '';

  if (partida) {
    const r = calcularCobroTiempo(entradaCalculoDesdePartida(partida, ahora));
    const segundos = segundosJugados(partida, msVivo);
    const contratados = partida.minutosContratados ?? 0;
    const enFijo = partida.modalidad !== 'LIBRE' && contratados > 0;
    if (enFijo && !r.excedeContratado) {
      cronometro = `Quedan ${formatoCronometro(Math.max(0, contratados * 60 - segundos))}`;
    } else if (enFijo && r.excedeContratado) {
      cronometro = `Extra ${formatoCronometro(Math.max(0, segundos - contratados * 60))}`;
      cronometroAcento = true;
    } else {
      cronometro = formatoCronometro(segundos);
    }
    const bloque = partida.tarifaAplicada.minutosBloque || 15;
    const minutosReales = segundos / 60;
    avance = bloque > 0 ? Math.min(1, (minutosReales % bloque) / bloque) : 0;
    const t = partida.tarifaAplicada;
    const precio =
      t.franjas[0]?.precioHora != null ? `${formatoBs(t.franjas[0].precioHora)}/h` : '—';
    regla = `Bloque ${t.minutosBloque} · tol. ${t.minutosTolerancia} · ${precio}`;
    if (partida.modalidad === 'FIJO' && partida.minutosContratados) {
      const contrato = formatoDuracion(partida.minutosContratados);
      regla = `Fijo ${contrato} · ${regla}`;
    }
    if (r.proximoCambio) {
      const { minutosFaltantes, montoSiguiente } = r.proximoCambio;
      aviso = `Cobrar ahora ${formatoBs(r.monto)} · en ${minutosFaltantes} min pasa a ${formatoBs(montoSiguiente)}`;
    } else if (r.excedeContratado) {
      aviso = `Tiempo contratado superado · ${formatoBs(r.monto)}`;
    }
  }

  const puedeExtender = Boolean(partida?.modalidad === 'FIJO' && partida.minutosContratados != null);

  return (
    <section className="flex min-h-0 w-full shrink-0 flex-col border-[var(--lin)] bg-[var(--sup)] lg:min-h-0 lg:w-[min(340px,100%)] lg:flex-1 lg:overflow-hidden lg:border-l">
      <div className="relative h-[120px] bg-[var(--ele)]" style={{ backgroundColor: mesa.colorInsignia || undefined }}>
        <Image src={imagenMesa(mesa)} alt="" fill sizes="340px" className="object-cover" />
        <div className="absolute inset-0 bg-[rgba(0,0,0,0.45)]" />
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 px-4 py-3">
          <Insignia numero={numeroInsignia(mesa)} color={mesa.colorInsignia || '#2a3a4a'} />
          <div className="min-w-0 text-white">
            <p className="truncate text-xs uppercase tracking-wide opacity-80">{descripcionMesa(mesa)}</p>
            <h2 className="titulo-md truncate">{mesa.nombre}</h2>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
        <p className={['cifras-xl text-center', cronometroAcento ? 'texto-acento' : ''].join(' ')}>{cronometro}</p>
        {partida ? (
          <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--ele)]" aria-hidden>
            <div
              className="barra-bloque-tiempo h-full bg-[var(--txt)]"
              style={{ width: `${Math.round(avance * 100)}%` }}
            />
          </div>
        ) : null}

        {regla ? <BloqueRegla texto={regla} /> : null}

        <BloqueDetalleTiempo partida={partida} desfaseMs={desfaseMs} />

        {aviso ? (
          <div className="flex gap-2 rounded-md border-2 border-[var(--excedida)] bg-[rgba(255,107,0,0.12)] px-3 py-2.5 text-sm">
            <Icono nombre="cobrar" tamano={18} className="shrink-0 text-[var(--excedida)]" />
            <p>{aviso}</p>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <BotonAccion
            etiqueta="Traspasar"
            icono="mover"
            disabled={!puedeAbrir || !partida}
            onClick={onTraspasar}
          />
          {mostrarPausa ? (
            <BotonAccion
              etiqueta={pausada ? 'Reanudar' : 'Pausar'}
              icono={pausada ? 'reanudar' : 'pausa'}
              disabled={!puedeAbrir || !partida || ocupado}
              onClick={onPausar}
            />
          ) : null}
          <BotonAccion
            etiqueta="Dividir cuenta"
            icono="clientes"
            disabled={dividirDeshabilitado}
            title={motivoSinDividir}
            onClick={() => onDividir?.()}
          />
          <BotonAccion
            etiqueta="+30 min"
            icono="reanudar"
            disabled={!puedeAbrir || !puedeExtender || ocupado}
            onClick={onExtender}
          />
        </div>
      </div>
    </section>
  );
}

function BloqueRegla({ texto }: { texto: string }) {
  return (
    <div className="rounded-md border border-[var(--lin)] bg-[var(--sup)] px-3 py-2 text-xs text-[var(--sec)]">
      <span className="etiqueta block text-[var(--sec)]">Regla</span>
      {texto}
    </div>
  );
}

function BotonAccion({
  etiqueta,
  icono,
  disabled,
  title,
  onClick,
}: {
  etiqueta: string;
  icono: 'mover' | 'pausa' | 'reanudar' | 'clientes';
  disabled?: boolean;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      className={[
        'btn-chip-catalogo flex min-h-[66px] flex-col items-center justify-center gap-1.5',
        'rounded-sm border border-[var(--linf)] bg-[var(--bg)] text-sm font-semibold',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pano)]',
        'disabled:cursor-not-allowed disabled:opacity-45',
      ].join(' ')}
      onClick={onClick}
    >
      <Icono nombre={icono} tamano={22} />
      {etiqueta}
    </button>
  );
}