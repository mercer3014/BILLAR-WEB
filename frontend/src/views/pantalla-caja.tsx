'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState, type ReactNode } from 'react';
import {
  EVENTOS_CAJA,
  EVENTOS_SALON,
  limiteMovimientoCaja,
  tienePermiso,
  type ClaseMovimientoCaja,
  type CodigoPermiso,
  type ReporteCaja,
  type ResumenTurnoCaja,
} from '@taco/shared';
import { AperturaCaja } from '@/components/caja/apertura-caja';
import { DialogoCierre } from '@/components/caja/dialogo-cierre';
import { DialogoMovimiento } from '@/components/caja/dialogo-movimiento';
import { DialogoReporte } from '@/components/caja/dialogo-reporte';
import { CLAVE_HISTORIAL_CAJA, HistorialCajas } from '@/components/caja/historial-cajas';
import { PanelCobros } from '@/components/caja/panel-cobros';
import { ResumenTurno } from '@/components/caja/resumen-turno';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { avisar } from '@/components/ui/dialogo';
import { useDenominaciones, useInvalidarCaja, useMotivosCaja, useTurnoCaja } from '@/hooks/use-caja';
import { useTiempoReal } from '@/hooks/use-tiempo-real';
import { obtenerReporteX } from '@/services/caja.service';

type DialogoCaja =
  | { tipo: 'movimiento'; clase: ClaseMovimientoCaja }
  /** Copia del turno al abrir el cierre: el diálogo no desaparece cuando el turno deja de estar vigente */
  | { tipo: 'cierre'; turno: ResumenTurnoCaja }
  | { tipo: 'reporte'; reporte: ReporteCaja; desdeHistorial?: boolean };

type Vista = 'turno' | 'historial';

/** Cobros de mesa (eventos del salón) y movimientos de caja. */
const EVENTOS = [
  EVENTOS_CAJA.cambio,
  EVENTOS_SALON.cambioMesa,
  EVENTOS_SALON.cambioGeneral,
];

export function PantallaCaja() {
  const { usuario } = useSesion();
  const puede = (codigo: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo);
  const puedeOperar = puede('caja.abrir_cerrar');

  const invalidar = useInvalidarCaja();
  const sinConexion = useTiempoReal(EVENTOS, invalidar, usuario.sucursal?.id);
  const consulta = useTurnoCaja({ enabled: puedeOperar, refetchInterval: sinConexion ? 30_000 : false });
  const denominaciones = useDenominaciones(puedeOperar);
  const motivos = useMotivosCaja(puedeOperar && puede('caja.movimientos'));

  const puedeVerHistorial = puede('caja.ver_esperado');
  const cliente = useQueryClient();
  const [vista, setVista] = useState<Vista>('turno');
  const [dialogo, setDialogo] = useState<DialogoCaja | null>(null);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const cerrarDialogo = useCallback(() => setDialogo(null), []);

  const verReporteX = async () => {
    setCargandoReporte(true);
    try {
      setDialogo({ tipo: 'reporte', reporte: await obtenerReporteX() });
    } catch (err) {
      invalidar();
      await avisar({
        titulo: 'No se pudo preparar el resumen del turno',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setCargandoReporte(false);
    }
  };

  if (!puedeOperar) {
    return (
      <Marco>
        <p className="py-16 text-center text-[var(--sec)]">No tienes permiso para operar la caja en esta sucursal.</p>
      </Marco>
    );
  }

  const turno = consulta.data?.turno ?? null;
  const error = consulta.error ?? denominaciones.error;

  let contenido: ReactNode;
  if (consulta.data && denominaciones.data) {
    contenido = turno ? (
      <ResumenTurno
        turno={turno}
        puedeMover={puede('caja.movimientos')}
        puedeVerReporte={puede('caja.ver_esperado')}
        puedeCerrar={turno.cajero.id === usuario.usuario.id || puede('caja.aprobar_diferencia')}
        // Quien verifica pagos los tiene abajo con sus botones
        ocultarPendientes={puede('caja.confirmar_qr')}
        cargandoReporte={cargandoReporte}
        onMovimiento={(clase) => setDialogo({ tipo: 'movimiento', clase })}
        onReporteX={() => void verReporteX()}
        onCerrar={() => setDialogo({ tipo: 'cierre', turno })}
      />
    ) : (
      <AperturaCaja cajas={consulta.data.cajas} denominaciones={denominaciones.data} />
    );
  } else if (error) {
    contenido = (
      <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
        <p className="text-[var(--sec)]">{error.message}</p>
        <Boton
          variante="primario"
          onClick={() => {
            void consulta.refetch();
            void denominaciones.refetch();
          }}
        >
          Reintentar
        </Boton>
      </div>
    );
  } else {
    contenido = (
      <div className="mx-auto flex w-full max-w-[64rem] flex-col gap-3" aria-busy="true" aria-label="Cargando la caja">
        <div className="h-10 animate-pulse rounded-sm bg-[var(--ele)]" />
        <div className="h-52 animate-pulse rounded-md bg-[var(--ele)]" />
      </div>
    );
  }

  return (
    <Marco>
      {sinConexion ? (
        <p className="text-center text-xs text-[var(--sec)]" role="status">
          Sin conexión en vivo
        </p>
      ) : null}
      {puedeVerHistorial ? (
        <div className="mx-auto w-full max-w-[88rem]">
          <div
            className="inline-flex overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)]"
            role="group"
            aria-label="Qué ver"
          >
            {(
              [
                ['turno', 'Caja de hoy'],
                ['historial', 'Historial de cajas'],
              ] as const
            ).map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={vista === valor}
                onClick={() => setVista(valor)}
                className={[
                  'h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--linf)] px-3.5 text-sm font-semibold first:border-l-0',
                  vista === valor ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--sec)] hover:text-[var(--txt)]',
                ].join(' ')}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {vista === 'historial' && puedeVerHistorial ? (
        <HistorialCajas onVerReporte={(reporte) => setDialogo({ tipo: 'reporte', reporte, desdeHistorial: true })} />
      ) : (
        <>
          {contenido}
          <PanelCobros />
        </>
      )}

      {dialogo?.tipo === 'movimiento' ? (
        <DialogoMovimiento
          clase={dialogo.clase}
          motivos={motivos.data ?? []}
          limite={usuario.usuario.esPropietario ? null : limiteMovimientoCaja(usuario.permisos['caja.movimientos'])}
          onCerrar={cerrarDialogo}
        />
      ) : null}
      {dialogo?.tipo === 'cierre' && denominaciones.data ? (
        <DialogoCierre
          // Las cuentas abiertas se actualizan en vivo mientras sea el mismo turno
          turno={turno?.id === dialogo.turno.id ? turno : dialogo.turno}
          denominaciones={denominaciones.data}
          onCerrar={cerrarDialogo}
          onCerrado={(reporte) => {
            void cliente.invalidateQueries({ queryKey: CLAVE_HISTORIAL_CAJA });
            setDialogo({ tipo: 'reporte', reporte });
          }}
        />
      ) : null}
      {dialogo?.tipo === 'reporte' ? (
        <DialogoReporte
          reporte={dialogo.reporte}
          desdeHistorial={dialogo.desdeHistorial}
          conHistorial={puedeVerHistorial}
          onCerrar={cerrarDialogo}
        />
      ) : null}
    </Marco>
  );
}

function Marco({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">{children}</div>;
}
