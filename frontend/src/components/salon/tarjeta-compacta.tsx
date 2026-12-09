'use client';

import { formatoHora } from '@/utils/fecha';
import Image from 'next/image';
import { memo } from 'react';
import { calcularCobroTiempo, type MesaSalon, type PartidaEnCurso } from '@taco/shared';
import {
  cuentaDeMesa,
  mostrarControlPausa,
  puedeAbrirse,
  type AccionMesa,
  type AlAccionarMesa,
  type PermisosMesa,
} from '@/components/salon/acciones-mesa';
import { Chip } from '@/components/ui/chip';
import { Icono } from '@/components/ui/icono';
import { useAhoraServidor } from '@/hooks/use-ahora-servidor';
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
  desfaseMs: number;
  permisos: PermisosMesa;
  ocupado: boolean;
  onAccion: AlAccionarMesa;
};

/** Lo único de la tarjeta que depende del reloj: tiempo cobrado más consumo. */
function MontoPartida({ partida, desfaseMs }: { partida: PartidaEnCurso; desfaseMs: number }) {
  const ahora = useAhoraServidor(partida, desfaseMs);
  const r = calcularCobroTiempo(entradaCalculoDesdePartida(partida, ahora));
  return formatoBs(Math.max(0, r.monto + partida.consumo - (partida.descuento ?? 0)));
}

export const TarjetaCompacta = memo(function TarjetaCompacta({
  mesa,
  desfaseMs,
  permisos,
  ocupado,
  onAccion,
}: PropsTarjetaCompacta) {
  const tipo = tipoFiltroDesdeMesa(mesa);
  const icono = iconoPorTipoFiltro(tipo);
  const estadoUi = estadoMesaUi(mesa.estado);
  const abrible = puedeAbrirse(mesa, permisos);
  const conCuenta = cuentaDeMesa(mesa) !== null;
  const pausada = mesa.estado === 'PAUSADA';
  const mostrarPausa = mostrarControlPausa(mesa);
  let monto = '—';
  let secundario = mesa.descripcion ?? descripcionMesa(mesa);
  const textoChip = mesa.estado === 'INACTIVA' ? 'INACTIVA' : mesa.estado === 'MANTENIMIENTO' ? 'MANT.' : undefined;

  if (!mesa.partida && mesa.cuentaAbierta) {
    // Mesa de solo consumo: no hay reloj, solo lo que van consumiendo
    monto = formatoBs(Math.max(0, mesa.cuentaAbierta.consumo - (mesa.cuentaAbierta.descuento ?? 0)));
  } else if (!mesa.partida && mesa.estado === 'RESERVADA' && mesa.reserva) {
    monto = mesa.reserva.contacto;
    const inicio = new Date(mesa.reserva.iniciaEn);
    secundario = `${formatoHora(inicio)} · ${mesa.reserva.contacto}`;
  }

  const colorBola = mesa.colorInsignia || '#2a3a4a';

  const acciones: { accion: AccionMesa; texto: string; etiqueta: string }[] = [];
  if (mesa.partida && permisos.abrir) {
    if (mostrarPausa) {
      const texto = pausada ? 'Reanudar' : 'Pausar';
      acciones.push({ accion: pausada ? 'reanudar' : 'pausar', texto, etiqueta: `${texto} ${mesa.nombre}` });
    }
    acciones.push({ accion: 'traspasar', texto: 'Mover', etiqueta: `Mover ${mesa.nombre} a otra mesa` });
  }
  if (conCuenta && permisos.agregar) {
    acciones.push({ accion: 'agregar', texto: 'Agregar', etiqueta: `Agregar a ${mesa.nombre}` });
  }
  if (conCuenta && permisos.cobrar) {
    acciones.push({ accion: 'cobrar', texto: 'Cobrar', etiqueta: `Cobrar ${mesa.nombre}` });
  }

  return (
    <article
      data-mesa={mesa.id}
      className={[
        'relative flex min-h-[88px] min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--sup)]',
        abrible ? 'transition-[border-color] duration-150 hover:border-[var(--txt)]' : '',
      ].join(' ')}
      style={{ ['--c' as string]: colorEstado[mesa.estado] }}
    >
      <div className="flex min-w-0 flex-1">
        <div className="relative min-h-[88px] w-20 shrink-0" style={{ backgroundColor: colorBola }}>
          <Image src={imagenMesa(mesa)} alt={mesa.nombre} fill sizes="80px" className="object-cover" />
          <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.3)]" aria-hidden />
          <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
            <Icono nombre={icono} tamano={22} className="text-white" />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-3 py-2">
          <h2 className="titulo-md min-w-0 truncate" title={mesa.nombre}>
            {mesa.nombre}
          </h2>
          <div className="flex min-w-0 items-center gap-2">
            <Chip estado={estadoUi} texto={textoChip} />
            {secundario ? <p className="min-w-0 truncate text-sm text-[var(--sec)]">{secundario}</p> : null}
          </div>
          <p className="cifras-lg">
            {mesa.partida ? <MontoPartida partida={mesa.partida} desfaseMs={desfaseMs} /> : monto}
          </p>
        </div>
      </div>
      {acciones.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 border-t border-[var(--lin)] p-1.5">
          {acciones.map(({ accion, texto, etiqueta }) => (
            <button
              key={texto}
              type="button"
              className={[
                'min-h-[var(--control-h)] flex-1 rounded-sm px-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50',
                accion === 'agregar'
                  ? 'bg-[var(--txt)] text-[var(--bg)]'
                  : 'border border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)]',
              ].join(' ')}
              aria-label={etiqueta}
              disabled={ocupado && (accion === 'pausar' || accion === 'reanudar')}
              onClick={() => onAccion(accion, mesa)}
            >
              {texto}
            </button>
          ))}
        </div>
      ) : null}
      {abrible ? (
        <button
          type="button"
          className="absolute inset-0 z-[2] cursor-pointer rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)]"
          aria-label={`Abrir ${mesa.nombre}`}
          onClick={() => onAccion('abrir', mesa)}
        />
      ) : null}
    </article>
  );
});
