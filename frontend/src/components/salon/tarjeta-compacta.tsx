'use client';

import Image from 'next/image';
import { Chip } from '@/components/ui/chip';
import { Icono } from '@/components/ui/icono';
import { iconoPorTipo, type MesaEjemplo } from '@/mocks/salon.mock';

const colorEstado: Record<MesaEjemplo['estado'], string> = {
  libre: 'var(--libre)',
  ocupada: 'var(--ocupada)',
  excedida: 'var(--excedida)',
  pausada: 'var(--pausada)',
  reservada: 'var(--reservada)',
};

type PropsTarjetaCompacta = {
  mesa: MesaEjemplo;
};

export function TarjetaCompacta({ mesa }: PropsTarjetaCompacta) {
  const icono = iconoPorTipo[mesa.tipo];
  const monto = mesa.montoEtiqueta ?? '—';

  return (
    <article
      className="relative flex min-h-[88px] min-w-0 flex-1 overflow-hidden rounded-[var(--radio-chico)] border border-[var(--lin)] bg-[var(--sup)]"
      style={{ ['--c' as string]: colorEstado[mesa.estado] }}
    >
      <div className="absolute bottom-0 left-0 top-0 w-1.5 bg-[var(--c)]" aria-hidden />
      <div className="relative ml-1.5 h-[88px] w-20 shrink-0" style={{ backgroundColor: mesa.fotoRespaldo }}>
        <Image
          src={mesa.imagen}
          alt={mesa.nombre}
          fill
          sizes="80px"
          className="object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.3)]" aria-hidden />
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <Icono nombre={icono} tamano={22} className="text-white" />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="titulo-md min-w-0 flex-1 truncate">{mesa.nombre}</h2>
          <Chip estado={mesa.estado} texto={mesa.textoChip} />
        </div>
        {mesa.textoSecundario ? (
          <p className="truncate text-sm text-[var(--sec)]">{mesa.textoSecundario}</p>
        ) : null}
        <p className="cifras-lg">{monto}</p>
      </div>
    </article>
  );
}