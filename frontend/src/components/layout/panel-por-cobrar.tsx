'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  tienePermiso,
  type CodigoPermiso,
  type CuentaPorCobrar,
  type ResultadoCobro,
} from '@taco/shared';
import { HojaLateral } from '@/components/layout/hoja-lateral';
import { useSesion } from '@/components/providers/contexto-sesion';
import { DialogoCobrar } from '@/components/salon/dialogo-cobrar';
import { DialogoCobrado } from '@/components/salon/dialogo-cobrado';
import { DialogoMotivo } from '@/components/salon/dialogo-motivo';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { avisar } from '@/components/ui/dialogo';
import { CLAVE_COBROS, useInvalidarOperacion } from '@/hooks/use-cuenta';
import { anularCuenta, obtenerPorCobrar } from '@/services/cuentas.service';
import { tiempoRelativo } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

type PanelCtx = {
  abrir: (cuentaId?: string) => void;
};

const CtxPanel = createContext<PanelCtx | null>(null);

export function usePanelPorCobrar(): PanelCtx {
  const ctx = useContext(CtxPanel);
  if (!ctx) throw new Error('Falta ProveedorPanelPorCobrar');
  return ctx;
}

export function ProveedorPanelPorCobrar({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const [focoId, setFocoId] = useState<string | undefined>();
  const abrir = useCallback((cuentaId?: string) => {
    setFocoId(cuentaId);
    setAbierto(true);
  }, []);
  const valor = useMemo(() => ({ abrir }), [abrir]);
  return (
    <CtxPanel.Provider value={valor}>
      {children}
      {abierto ? <ContenidoPanel focoId={focoId} onCerrar={() => setAbierto(false)} /> : null}
    </CtxPanel.Provider>
  );
}

function ContenidoPanel({ focoId, onCerrar }: { focoId?: string; onCerrar: () => void }) {
  const { usuario } = useSesion();
  const puede = (c: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, c);
  const cobra = puede('cuentas.cobrar');
  const invalidar = useInvalidarOperacion();
  const consulta = useQuery({
    queryKey: [...CLAVE_COBROS, 'por-cobrar'],
    queryFn: obtenerPorCobrar,
    enabled: cobra,
    staleTime: 0,
  });

  const [cobrando, setCobrando] = useState<CuentaPorCobrar | null>(null);
  const [cobrado, setCobrado] = useState<{ etiqueta: string; resultado: ResultadoCobro } | null>(null);
  const [anulando, setAnulando] = useState<CuentaPorCobrar | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const ordenadas = useMemo(() => {
    const filas = consulta.data ?? [];
    const copia = [...filas];
    if (focoId) {
      copia.sort((a, b) => (a.id === focoId ? -1 : b.id === focoId ? 1 : 0));
    }
    return copia;
  }, [consulta.data, focoId]);

  const etiquetaMesa = (c: CuentaPorCobrar) => {
    if (c.mesa) return c.mesa;
    if (c.origen === 'MOSTRADOR') return 'Mostrador';
    return 'Sin mesa';
  };

  const anular = async (c: CuentaPorCobrar, motivo: string) => {
    setOcupado(c.id);
    try {
      await anularCuenta(c.id, { motivo });
      invalidar();
      setAnulando(null);
    } catch (err) {
      await avisar({ titulo: 'No se anuló', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      setOcupado(null);
    }
  };

  return (
    <>
      <HojaLateral abierto titulo="Por cobrar" onCerrar={onCerrar}>
        {!cobra ? (
          <p className="p-4 text-sm text-[var(--sec)]">No tienes permiso para ver las cuentas por cobrar.</p>
        ) : consulta.isPending ? (
          <p className="p-4 text-sm text-[var(--sec)]">Cargando…</p>
        ) : ordenadas.length === 0 ? (
          <p className="p-4 text-sm text-[var(--sec)]">No hay cuentas pendientes.</p>
        ) : (
          <ul className="divide-y divide-[var(--lin)]">
            {ordenadas.map((c) => (
              <li
                key={c.id}
                className={[
                  'flex flex-col gap-2 px-4 py-3',
                  c.id === focoId ? 'bg-[var(--ele)]' : '',
                ].join(' ')}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="min-w-0 flex-1 break-words text-sm">
                    <b>Cuenta N.º {c.numero}</b>
                    <span className="block text-xs text-[var(--sec)]">
                      {etiquetaMesa(c)} · {tiempoRelativo(c.abiertaEn)}
                    </span>
                    {c.cuentaOrigenNumero ? (
                      <span className="block text-xs text-[var(--sec)]">Dividida de la cuenta #{c.cuentaOrigenNumero}</span>
                    ) : null}
                    {c.nota ? <span className="block text-xs text-[var(--sec)]">{c.nota}</span> : null}
                  </span>
                  <span className="cifras-md shrink-0 tabular-nums">{formatoBs(c.saldo)}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {c.mesaId ? (
                    <Link href={`/salon/${c.mesaId}`} className="inline-flex min-h-[var(--control-h)] items-center rounded-sm border border-[var(--linf)] px-3 py-2 text-xs font-semibold">
                      Ir a la mesa
                    </Link>
                  ) : null}
                  <Boton variante="primario" className="!min-h-[var(--control-h)] !px-3 !text-xs" onClick={() => setCobrando(c)}>
                    Cobrar
                  </Boton>
                  {puede('cuentas.anular') ? (
                    <BotonIcono
                      icono="basurero"
                      etiqueta={`Anular cuenta N.º ${c.numero}`}
                      className="text-[var(--ocupada)]"
                      peligro
                      disabled={ocupado === c.id}
                      onClick={() => setAnulando(c)}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </HojaLateral>

      {cobrando ? (
        <DialogoCobrar
          cuentaId={cobrando.id}
          nombreMesa={`cuenta N.º ${cobrando.numero}`}
          onCerrar={() => setCobrando(null)}
          onCobrado={(resultado) => {
            setCobrado({ etiqueta: `Cuenta N.º ${cobrando.numero}`, resultado });
            setCobrando(null);
            invalidar();
          }}
        />
      ) : null}
      {cobrado ? (
        <DialogoCobrado
          titulo={`${cobrado.etiqueta} ${cobrado.resultado.fiado ? 'fiada' : 'cobrada'}`}
          resultado={cobrado.resultado}
          onCerrar={() => {
            setCobrado(null);
            invalidar();
          }}
        />
      ) : null}
      {anulando ? (
        <DialogoMotivo
          titulo="¿Anular la cuenta?"
          mensaje={`La cuenta N.º ${anulando.numero} (${formatoBs(anulando.saldo)}) dejará de figurar por cobrar.`}
          textoConfirmar="Anular cuenta"
          tituloError="No se anuló"
          onConfirmar={(motivo) => anular(anulando, motivo)}
          onCerrar={() => setAnulando(null)}
        />
      ) : null}
    </>
  );
}