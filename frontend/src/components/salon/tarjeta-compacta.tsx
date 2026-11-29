'use client';

import { formatoHora } from '@/utils/fecha';
import Image from 'next/image';
import { calcularCobroTiempo, type MesaSalon } from '@taco/shared';
import { Chip } from '@/components/ui/chip';
import { Icono } from '@/components/ui/icono';
import { formatoBs } from '@/utils/formato';
import {
  descripcionMesa,
  entradaCalculoDesdePartida,
  estadoMesaUi,
  iconoPorTipoFiltro,
  imagenMesa,
  tipoFiltroDesdeMesa,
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

type PropsTarjetaCompacta = {
  mesa: MesaSalon;
  ahora: Date;
};

export function TarjetaCompacta({ mesa, ahora }: PropsTarjetaCompacta) {
  const tipo = tipoFiltroDesdeMesa(mesa);
  const icono = iconoPorTipoFiltro(tipo);
  const estadoUi = estadoMesaUi(mesa.estado);
  let monto = '—';
  let secundario = mesa.descripcion ?? descripcionMesa(mesa);

  if (mesa.partida) {
    const r = calcularCobroTiempo(entradaCalculoDesdePartida(mesa.partida, ahora));
    monto = formatoBs(r.monto + mesa.partida.consumo);
  } else if (mesa.cuentaAbierta) {
    // Mesa de solo consumo: no hay reloj, solo lo que van consumiendo
    monto = formatoBs(mesa.cuentaAbierta.consumo);
  } else if (mesa.estado === 'RESERVADA' && mesa.reserva) {
    monto = mesa.reserva.contacto;
    const inicio = new Date(mesa.reserva.iniciaEn);
    secundario = `${formatoHora(inicio)} · ${mesa.reserva.contacto}`;
  }

  const colorBola = mesa.colorInsignia || '#2a3a4a';

  return (
    <article
      className="relative flex min-h-[88px] min-w-0 flex-1 overflow-hidden rounded-[var(--radio-chico)] border border-[var(--lin)] bg-[var(--sup)]"
      style={{ ['--c' as string]: colorEstado[mesa.estado] }}
    >
      <div className="absolute bottom-0 left-0 top-0 w-1.5 bg-[var(--c)]" aria-hidden />
      <div className="relative ml-1.5 h-[88px] w-20 shrink-0" style={{ backgroundColor: colorBola }}>
        <Image src={imagenMesa(mesa)} alt={mesa.nombre} fill sizes="80px" className="object-cover" />
        <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.3)]" aria-hidden />
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <Icono nombre={icono} tamano={22} className="text-white" />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="titulo-md min-w-0 flex-1 truncate">{mesa.nombre}</h2>
          <Chip estado={estadoUi} />
        </div>
        {secundario ? <p className="truncate text-sm text-[var(--sec)]">{secundario}</p> : null}
        <p className="cifras-lg">{monto}</p>
      </div>
    </article>
  );
}