'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io } from 'socket.io-client';
import { EVENTOS_SALON, tienePermiso, type CodigoPermiso, type MesaSalon, type ResultadoCobro } from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { avisar } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { cuentaDeMesa, type AlAccionarMesa, type PermisosMesa } from '@/components/salon/acciones-mesa';
import { DialogoAbrirMesa } from '@/components/salon/dialogo-abrir-mesa';
import { DialogoCobrado } from '@/components/salon/dialogo-cobrado';
import { DialogoCobrar } from '@/components/salon/dialogo-cobrar';
import { DialogoTraspaso } from '@/components/salon/dialogo-traspaso';
import { TarjetaCompacta } from '@/components/salon/tarjeta-compacta';
import { TarjetaMesaViva } from '@/components/salon/tarjeta-mesa-viva';
import { invalidarOperacion } from '@/hooks/use-cuenta';
import { CLAVE_SALON, useResumenSalon } from '@/hooks/use-resumen-salon';
import { origenServidor } from '@/services/api';
import { pausarSesion, reanudarSesion } from '@/services/cuentas.service';
import {
  conteosPorEstadoApi,
  conteosPorTipoApi,
  esMesaCompactaApi,
  esMesaGrillaApi,
  iconoPorTipoFiltro,
  offsetServidorMs,
  tipoFiltroDesdeMesa,
  zonasDesdeMesas,
  type TipoMesaFiltro,
} from '@/utils/salon-vista';

type DialogoSalon =
  | { tipo: 'abrir'; mesa: MesaSalon }
  | { tipo: 'traspaso'; mesa: MesaSalon }
  | { tipo: 'cobrar'; cuentaId: string; nombreMesa: string }
  | { tipo: 'cobrado'; nombreMesa: string; resultado: ResultadoCobro };

export function PantallaSalon() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { usuario } = useSesion();
  const sucursalId = usuario.sucursal?.id;
  const [dialogo, setDialogo] = useState<DialogoSalon | null>(null);
  const [pausando, setPausando] = useState<ReadonlySet<string>>(() => new Set());
  const [tipoFiltro, setTipoFiltro] = useState<TipoMesaFiltro>('todas');
  const [estadoFiltro, setEstadoFiltro] = useState<MesaSalon['estado'] | 'todas'>('todas');
  const [zonaFiltro, setZonaFiltro] = useState<string>('todas');
  const [sinConexionVivo, setSinConexionVivo] = useState(false);

  const consulta = useResumenSalon({
    // Las barras comparten la caché: al entrar se pide de nuevo para no perder cambios previos al socket
    refetchOnMount: 'always',
    refetchInterval: sinConexionVivo ? 30_000 : false,
  });

  // Con la hora de llegada de la respuesta, una copia en caché no atrasa los cronómetros
  const desfaseMs = consulta.data
    ? offsetServidorMs(consulta.data.ahoraServidor, consulta.dataUpdatedAt)
    : 0;

  // Depende de la sucursal: al cambiarla el servidor corta el socket y hay que abrir otro
  useEffect(() => {
    const socket = io(`${origenServidor()}/tiempo-real`, { withCredentials: true, autoConnect: true });

    const invalidar = () => invalidarOperacion(queryClient);

    socket.on('connect', () => {
      setSinConexionVivo(false);
      // Lo que cambió mientras no había conexión
      invalidar();
    });
    socket.on('disconnect', () => setSinConexionVivo(true));
    socket.on(EVENTOS_SALON.cambioMesa, invalidar);
    socket.on(EVENTOS_SALON.cambioGeneral, invalidar);

    return () => {
      socket.off();
      socket.disconnect();
    };
  }, [queryClient, sucursalId]);

  const puede = useCallback(
    (codigo: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo),
    [usuario],
  );
  const permisos = useMemo<PermisosMesa>(
    () => ({
      abrir: puede('mesas.abrir'),
      agregar: puede('cuentas.agregar_item'),
      cobrar: puede('cuentas.cobrar'),
    }),
    [puede],
  );

  // Al cerrar un diálogo el foco vuelve a quien lo abrió o, si ya no existe, a la misma mesa
  const origenFoco = useRef<{ mesaId: string; elemento: Element | null } | null>(null);
  const hayDialogo = useRef(false);
  useEffect(() => {
    hayDialogo.current = dialogo !== null;
  }, [dialogo]);

  const devolverFoco = useCallback(() => {
    const origen = origenFoco.current;
    if (!origen || hayDialogo.current) return;
    const { elemento, mesaId } = origen;
    if (elemento instanceof HTMLElement && elemento !== document.body && elemento.isConnected) elemento.focus();
    else document.querySelector<HTMLElement>(`[data-mesa="${mesaId}"] button`)?.focus();
  }, []);

  const cerrarDialogo = useCallback(() => setDialogo(null), []);

  const enPausa = useRef(new Set<string>());
  const pausarOReanudar = useCallback(
    async (accion: 'pausar' | 'reanudar', mesa: MesaSalon) => {
      if (!mesa.partida || enPausa.current.has(mesa.id)) return;
      enPausa.current.add(mesa.id);
      setPausando(new Set(enPausa.current));
      try {
        await (accion === 'pausar' ? pausarSesion : reanudarSesion)(mesa.partida.sesionId);
        // El botón sigue desactivado hasta que la tarjeta muestre el estado nuevo
        await queryClient.invalidateQueries({ queryKey: CLAVE_SALON });
      } catch (err) {
        invalidarOperacion(queryClient);
        await avisar({
          titulo: `No se pudo ${accion} ${mesa.nombre}`,
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      } finally {
        enPausa.current.delete(mesa.id);
        setPausando(new Set(enPausa.current));
      }
    },
    [queryClient],
  );

  const alAccionar = useCallback<AlAccionarMesa>(
    (accion, mesa) => {
      if (accion === 'pausar' || accion === 'reanudar') {
        void pausarOReanudar(accion, mesa);
        return;
      }
      origenFoco.current = { mesaId: mesa.id, elemento: document.activeElement };
      if (accion === 'abrir') {
        setDialogo({ tipo: 'abrir', mesa });
        return;
      }
      if (accion === 'traspasar') {
        setDialogo({ tipo: 'traspaso', mesa });
        return;
      }
      if (accion === 'agregar') {
        if (cuentaDeMesa(mesa)) router.push(`/salon/${mesa.id}`);
        return;
      }
      const cuentaId = cuentaDeMesa(mesa);
      if (cuentaId) setDialogo({ tipo: 'cobrar', cuentaId, nombreMesa: mesa.nombre });
    },
    [pausarOReanudar, router],
  );

  const mesas = useMemo(() => consulta.data?.mesas ?? [], [consulta.data?.mesas]);
  const zonas = useMemo(() => ['todas', ...zonasDesdeMesas(mesas)], [mesas]);
  const conteosTipo = useMemo(() => conteosPorTipoApi(mesas), [mesas]);
  const conteosEstado = useMemo(() => conteosPorEstadoApi(mesas), [mesas]);

  const mesasGrillaFiltradas = useMemo(() => {
    return mesas.filter((m) => {
      if (!esMesaGrillaApi(m)) return false;
      const tipo = tipoFiltroDesdeMesa(m);
      const tipoOk = tipoFiltro === 'todas' || tipo === tipoFiltro;
      const estadoOk = estadoFiltro === 'todas' || m.estado === estadoFiltro;
      const zonaOk = zonaFiltro === 'todas' || m.zona?.nombre === zonaFiltro;
      return tipoOk && estadoOk && zonaOk;
    });
  }, [mesas, tipoFiltro, estadoFiltro, zonaFiltro]);

  const mesasCompactasFiltradas = useMemo(() => {
    return mesas.filter((m) => {
      if (!esMesaCompactaApi(m)) return false;
      const tipo = tipoFiltroDesdeMesa(m);
      const tipoOk = tipoFiltro === 'todas' || tipo === tipoFiltro;
      const estadoOk = estadoFiltro === 'todas' || m.estado === estadoFiltro;
      const zonaOk = zonaFiltro === 'todas' || m.zona?.nombre === zonaFiltro;
      return tipoOk && estadoOk && zonaOk;
    });
  }, [mesas, tipoFiltro, estadoFiltro, zonaFiltro]);

  const cantidadMesasFiltradas = mesasGrillaFiltradas.length + mesasCompactasFiltradas.length;

  const mostrarGrilla = tipoFiltro === 'todas' || tipoFiltro === 'pool' || tipoFiltro === 'cartas';
  const mostrarCompactas = tipoFiltro === 'todas' || tipoFiltro === 'salas' || tipoFiltro === 'consumo';

  const filtrosTipo: {
    id: TipoMesaFiltro;
    etiqueta: string;
    icono?: ReturnType<typeof iconoPorTipoFiltro>;
  }[] = [
    { id: 'todas', etiqueta: 'Todas' },
    { id: 'pool', etiqueta: 'Billar', icono: iconoPorTipoFiltro('pool') },
    { id: 'cartas', etiqueta: 'Cartas', icono: iconoPorTipoFiltro('cartas') },
    { id: 'salas', etiqueta: 'Salas', icono: iconoPorTipoFiltro('salas') },
    { id: 'consumo', etiqueta: 'Consumo', icono: iconoPorTipoFiltro('consumo') },
  ];

  const filtrosEstado: {
    id: Exclude<MesaSalon['estado'], 'INACTIVA' | 'MANTENIMIENTO'>;
    clave: keyof typeof conteosEstado;
    etiqueta: string;
    color: string;
  }[] = [
    { id: 'LIBRE', clave: 'libre', etiqueta: 'Libres', color: 'var(--libre)' },
    { id: 'OCUPADA', clave: 'ocupada', etiqueta: 'Ocupadas', color: 'var(--ocupada)' },
    { id: 'EXCEDIDA', clave: 'excedida', etiqueta: 'Excedidas', color: 'var(--excedida)' },
    { id: 'PAUSADA', clave: 'pausada', etiqueta: 'Pausadas', color: 'var(--pausada)' },
    { id: 'RESERVADA', clave: 'reservada', etiqueta: 'Reservadas', color: 'var(--reservada)' },
  ];

  if (consulta.isPending) {
    return <EsqueletoSalon />;
  }

  // Fuera del contenido: si falla una recarga del salón, un cobro a medias no se pierde
  const dialogos =
    dialogo === null ? null : dialogo.tipo === 'abrir' ? (
      <DialogoAbrirMesa
        mesa={dialogo.mesa}
        onCerrar={cerrarDialogo}
        onCuentaCreada={() => router.push(`/salon/${dialogo.mesa.id}`)}
        alDevolverFoco={devolverFoco}
      />
    ) : dialogo.tipo === 'traspaso' ? (
      <DialogoTraspaso
        // La partida puede cambiar mientras se elige (otro equipo la pausa o la mueve)
        mesa={mesas.find((m) => m.id === dialogo.mesa.id) ?? dialogo.mesa}
        mesas={mesas}
        onCerrar={cerrarDialogo}
        alDevolverFoco={devolverFoco}
      />
    ) : dialogo.tipo === 'cobrado' ? (
      <DialogoCobrado
        titulo={`${dialogo.nombreMesa} ${dialogo.resultado.fiado ? 'fiada' : 'cobrada'}`}
        resultado={dialogo.resultado}
        onCerrar={cerrarDialogo}
        alDevolverFoco={devolverFoco}
      />
    ) : (
      <DialogoCobrar
        key={dialogo.cuentaId}
        cuentaId={dialogo.cuentaId}
        nombreMesa={dialogo.nombreMesa}
        partida={mesas.find((m) => cuentaDeMesa(m) === dialogo.cuentaId)?.partida ?? null}
        desfaseMs={desfaseMs}
        onCerrar={cerrarDialogo}
        onCobrado={(resultado) => setDialogo({ tipo: 'cobrado', nombreMesa: dialogo.nombreMesa, resultado })}
        alDevolverFoco={devolverFoco}
      />
    );

  const conDialogos = (contenido: ReactNode) => (
    <>
      {contenido}
      {dialogos}
    </>
  );

  if (consulta.isError) {
    return conDialogos(
      <EstadoErrorSalon
        mensaje={consulta.error instanceof Error ? consulta.error.message : 'No se pudo cargar el salón'}
        onReintentar={() => void consulta.refetch()}
      />,
    );
  }

  return conDialogos(
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-x-clip p-3 sm:p-4 lg:h-[calc(100dvh-var(--alto-barra))] lg:max-h-[calc(100dvh-var(--alto-barra))] lg:overflow-hidden">
      {sinConexionVivo ? (
        <p className="text-center text-xs text-[var(--sec)]" role="status">
          Sin conexión en vivo
        </p>
      ) : null}

      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-3">
        <div
          className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]"
          role="region"
          aria-label="Filtros por tipo"
        >
          <div
            className="flex w-max min-w-full flex-nowrap overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)] sm:w-auto sm:min-w-0 sm:flex-wrap"
            role="group"
            aria-label="Filtrar por tipo"
          >
            {filtrosTipo.filter((f) => f.id === 'todas' || conteosTipo[f.id] > 0).map((f) => {
              const activo = tipoFiltro === f.id;
              const count = conteosTipo[f.id];
              return (
                <button
                  key={f.id}
                  type="button"
                  className={[
                    'flex min-h-[var(--control-h)] items-center gap-2 border-l border-[var(--linf)] px-2.5 text-sm font-semibold first:border-l-0',
                    activo ? 'bg-[var(--txt)] text-[var(--bg)]' : '',
                  ].join(' ')}
                  onClick={() => setTipoFiltro(f.id)}
                  aria-pressed={activo}
                >
                  {f.icono ? (
                    <Icono nombre={f.icono} tamano={18} className={activo ? 'text-[var(--bg)]' : undefined} />
                  ) : null}
                  {f.etiqueta}
                  <span className={`cifras-sm ${activo ? 'text-[var(--bg)]' : 'text-[var(--sec)]'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          className="flex min-h-[var(--control-h)] items-center gap-2 rounded-sm border border-[var(--linf)] px-3 text-sm font-semibold"
          aria-label={`Zona: ${zonaFiltro === 'todas' ? 'todas' : zonaFiltro}`}
          onClick={() => {
            const idx = zonas.indexOf(zonaFiltro);
            const siguiente = zonas[(idx + 1) % zonas.length] ?? 'todas';
            setZonaFiltro(siguiente);
          }}
        >
          Zona: {zonaFiltro === 'todas' ? 'todas' : zonaFiltro}
          <Icono nombre="chevron-abajo" tamano={16} />
        </button>

        <div className="flex flex-1 flex-wrap items-center gap-1 text-xs lg:pl-1" role="group" aria-label="Filtrar por estado">
          {filtrosEstado.map((filtro) => (
            <Leyenda
              key={filtro.id}
              color={filtro.color}
              cantidad={conteosEstado[filtro.clave]}
              texto={filtro.etiqueta}
              activo={estadoFiltro === filtro.id}
              onClick={() => setEstadoFiltro((actual) => (actual === filtro.id ? 'todas' : filtro.id))}
            />
          ))}
        </div>

      </div>

      {mesas.length > 0 && cantidadMesasFiltradas === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center text-[var(--sec)]">
          <p>No hay mesas que coincidan con estos filtros.</p>
          <button
            type="button"
            className="min-h-[var(--control-h)] rounded-sm px-3 text-sm font-semibold text-[var(--txt)] underline underline-offset-2"
            onClick={() => {
              setTipoFiltro('todas');
              setEstadoFiltro('todas');
              setZonaFiltro('todas');
            }}
          >
            Limpiar filtros
          </button>
        </div>
      ) : null}

      {mesas.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center text-[var(--sec)]">
          <p>No hay mesas activas en esta sucursal.</p>
        </div>
      ) : null}

      {mostrarGrilla ? (
        <div className="salon-grilla grid min-h-0 min-w-0 flex-1 gap-3 overflow-y-auto min-[1920px]:gap-4">
          {mesasGrillaFiltradas.map((mesa) => (
            <div key={mesa.id} className="flex min-w-0 flex-col">
              {/* Sin partida no hay reloj: así un nuevo desfase no redibuja las mesas libres */}
              <TarjetaMesaViva
                mesa={mesa}
                desfaseMs={mesa.partida ? desfaseMs : 0}
                permisos={permisos}
                ocupado={pausando.has(mesa.id)}
                onAccion={alAccionar}
              />
            </div>
          ))}
        </div>
      ) : null}

      {mostrarCompactas && mesasCompactasFiltradas.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="etiqueta shrink-0 text-[var(--sec)]">
              {conteosTipo.salas > 0 ? 'Salas y mesas de consumo' : 'Mesas de consumo'}
            </h2>
            <div className="h-px min-w-0 flex-1 bg-[var(--lin)]" aria-hidden />
          </div>
          <div
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            role="list"
            aria-label="Salas y consumo"
          >
            {mesasCompactasFiltradas.map((mesa) => (
              <div key={mesa.id} className="flex min-w-0" role="listitem">
                <TarjetaCompacta
                  mesa={mesa}
                  desfaseMs={mesa.partida ? desfaseMs : 0}
                  permisos={permisos}
                  ocupado={pausando.has(mesa.id)}
                  onAccion={alAccionar}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>,
  );
}

function Leyenda({
  color,
  cantidad,
  texto,
  activo,
  onClick,
}: {
  color: string;
  cantidad: number;
  texto: string;
  activo: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={[
        'flex min-h-[var(--control-h)] items-center gap-1.5 rounded-sm px-1.5 text-left hover:bg-[var(--ele)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--pano)]',
        activo ? 'bg-[var(--ele)] outline outline-1 outline-[var(--linf)]' : '',
      ].join(' ')}
      aria-label={`Filtrar mesas ${texto.toLowerCase()}: ${cantidad}`}
      aria-pressed={activo}
      disabled={cantidad === 0 && !activo}
      onClick={onClick}
    >
      <i className="inline-block h-2.5 w-2.5 not-italic" style={{ background: color }} aria-hidden />
      <b className="cifras-sm">{cantidad}</b>
      <span className="text-[var(--sec)]">{texto}</span>
    </button>
  );
}

function EsqueletoSalon() {
  return (
    <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4" aria-busy="true" aria-label="Cargando salón">
      <div className="h-11 max-w-xl animate-pulse rounded-sm bg-[var(--ele)]" />
      <div className="salon-grilla grid flex-1 gap-3">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-64 animate-pulse rounded-md bg-[var(--ele)]" />
        ))}
      </div>
    </div>
  );
}

function EstadoErrorSalon({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <p className="text-[var(--sec)]">{mensaje}</p>
      <Boton variante="primario" onClick={onReintentar}>
        Reintentar
      </Boton>
    </div>
  );
}