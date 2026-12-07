'use client';

import { useEffect, useRef, useState } from 'react';
import { EnlaceBoton } from '@/components/ui/enlace-boton';
import { Icono } from '@/components/ui/icono';
import { HojaLateral } from '@/components/layout/hoja-lateral';
import { useAlertas } from '@/components/layout/proveedor-alertas';
import { formatoBs } from '@/utils/formato';
import { tiempoRelativo } from '@/utils/fecha';

/** Campana de la barra: insignia roja si hay urgentes, gris si solo hay avisos. */
export function CampanaAlertas() {
  const { alertas, abierto, abrir, cerrar, visible } = useAlertas();
  const [ahora, setAhora] = useState<Date | null>(null);
  const [pulsa, setPulsa] = useState(false);
  const previas = useRef<string | null>(null);

  const urgentes = alertas.filter((a) => a.gravedad === 'urgente');
  const claveUrgentes = urgentes.map((a) => a.id).join('|');

  useEffect(() => {
    const actualizar = () => setAhora(new Date());
    actualizar();
    const id = setInterval(actualizar, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (previas.current === null) {
      previas.current = claveUrgentes;
      return;
    }
    const antes = new Set(previas.current.split('|').filter(Boolean));
    const hayNueva = claveUrgentes.split('|').filter(Boolean).some((id) => !antes.has(id));
    previas.current = claveUrgentes;
    if (hayNueva) setPulsa(true);
  }, [claveUrgentes]);

  if (!visible) return null;

  const avisos = alertas.length - urgentes.length;
  const hayUrgentes = urgentes.length > 0;
  const cantidad = hayUrgentes ? urgentes.length : avisos;
  const etiqueta = hayUrgentes
    ? `Alertas, ${urgentes.length} urgentes`
    : avisos > 0
      ? `Alertas, ${avisos} avisos`
      : 'Alertas';

  return (
    <>
      <button
        type="button"
        className="relative flex h-9 w-9 items-center justify-center rounded-full [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 border border-[var(--lin)] text-[var(--sec)] hover:border-[var(--linf)] hover:text-[var(--txt)]"
        aria-label={etiqueta}
        aria-expanded={abierto}
        onClick={abrir}
      >
        <Icono nombre="campana" tamano={18} aria-hidden />
        {cantidad > 0 ? (
          <span
            className={[
              'absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center px-1 text-xs font-bold leading-none',
              hayUrgentes ? 'bg-[var(--peligro)] text-[var(--sobre-foto)]' : 'bg-[var(--ele)] text-[var(--sec)]',
              pulsa ? 'insignia-alerta' : '',
            ].join(' ')}
            onAnimationEnd={() => setPulsa(false)}
          >
            {cantidad > 99 ? '99' : cantidad}
          </span>
        ) : null}
      </button>
      <HojaLateral abierto={abierto} titulo="Alertas" onCerrar={cerrar}>
        {alertas.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--sec)]">No hay alertas.</p>
        ) : (
          <ul>
            {alertas.map((alerta) => (
              <li key={alerta.id} className="border-b border-[var(--lin)] px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={[
                        'break-words',
                        alerta.gravedad === 'urgente' ? 'font-semibold text-[var(--peligro)]' : 'font-semibold',
                      ].join(' ')}
                    >
                      {alerta.titulo}
                    </p>
                    <p className="mt-1 break-words text-sm text-[var(--sec)]">{alerta.detalle}</p>
                    <p className="mt-1 text-xs text-[var(--sec)]">
                      {ahora ? tiempoRelativo(alerta.desde, ahora) : ''}
                      {alerta.monto != null ? ` · ${formatoBs(alerta.monto)}` : ''}
                    </p>
                  </div>
                  <EnlaceBoton href={alerta.enlace} variante="secundario" onClick={cerrar}>
                    Ir
                  </EnlaceBoton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </HojaLateral>
    </>
  );
}
