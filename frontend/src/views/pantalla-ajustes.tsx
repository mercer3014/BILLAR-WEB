'use client';

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { tienePermiso, type CodigoPermiso } from '@taco/shared';
import { SeccionBitacora } from '@/components/ajustes/seccion-bitacora';
import { SeccionDispositivos } from '@/components/ajustes/seccion-dispositivos';
import { SeccionMesasZonas } from '@/components/ajustes/seccion-mesas-zonas';
import { SeccionSucursal } from '@/components/ajustes/seccion-sucursal';
import { SeccionSucursales } from '@/components/ajustes/seccion-sucursales';
import { SeccionTarifas } from '@/components/ajustes/seccion-tarifas';
import { SeccionTicket } from '@/components/ajustes/seccion-ticket';
import { SeccionUsuariosRoles } from '@/components/ajustes/seccion-usuarios-roles';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { Icono } from '@/components/ui/icono';

type IdSeccion =
  | 'sucursal'
  | 'sucursales'
  | 'mesas'
  | 'tarifas'
  | 'usuarios'
  | 'dispositivos'
  | 'ticket'
  | 'bitacora';

type SeccionAjustes = {
  id: IdSeccion;
  titulo: string;
  descripcion: string;
  visible: boolean;
  contenido: ReactNode;
};

export function PantallaAjustes() {
  const { usuario } = useSesion();
  const puede = useCallback(
    (codigo: CodigoPermiso) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo),
    [usuario],
  );

  const secciones = useMemo<SeccionAjustes[]>(
    () => [
      {
        id: 'sucursal',
        titulo: 'Sucursal',
        descripcion: 'Datos y parámetros del local',
        visible: puede('sucursales.gestionar') && usuario.usuario.esPropietario,
        contenido: <SeccionSucursal />,
      },
      {
        id: 'sucursales',
        titulo: 'Sucursales',
        descripcion: 'Locales de la organización',
        visible: puede('sucursales.gestionar') && usuario.usuario.esPropietario,
        contenido: <SeccionSucursales />,
      },
      {
        id: 'mesas',
        titulo: 'Mesas y zonas',
        descripcion: 'Salón y distribución',
        visible: puede('mesas.editar'),
        contenido: <SeccionMesasZonas />,
      },
      {
        id: 'tarifas',
        titulo: 'Tarifas',
        descripcion: 'Precios por tiempo',
        visible: puede('tarifas.editar'),
        contenido: <SeccionTarifas />,
      },
      {
        id: 'usuarios',
        titulo: 'Usuarios y roles',
        descripcion: 'Acceso y permisos',
        visible: puede('usuarios.gestionar'),
        contenido: <SeccionUsuariosRoles />,
      },
      {
        id: 'dispositivos',
        titulo: 'Dispositivos',
        descripcion: 'Equipos con PIN',
        visible: puede('dispositivos.gestionar'),
        contenido: <SeccionDispositivos />,
      },
      {
        id: 'ticket',
        titulo: 'Ticket',
        descripcion: 'Impresión y texto',
        visible: puede('configuracion.editar'),
        contenido: <SeccionTicket />,
      },
      {
        id: 'bitacora',
        titulo: 'Bitácora',
        descripcion: 'Historial de cambios',
        visible: puede('bitacora.ver'),
        contenido: <SeccionBitacora />,
      },
    ],
    [puede, usuario.usuario.esPropietario],
  );

  const visibles = useMemo(() => secciones.filter((s) => s.visible), [secciones]);
  const [activaElegida, setActivaElegida] = useState<IdSeccion | null>(null);
  /** En teléfono: null = lista de secciones; con id = sección abierta */
  const [movilAbierta, setMovilAbierta] = useState<IdSeccion | null>(null);

  const activaEscritorio = useMemo(() => {
    if (visibles.length === 0) return null;
    if (activaElegida && visibles.some((s) => s.id === activaElegida)) return activaElegida;
    return visibles[0]!.id;
  }, [visibles, activaElegida]);

  const seccionEscritorio = visibles.find((s) => s.id === activaEscritorio) ?? visibles[0];

  if (visibles.length === 0) {
    return (
      <MarcoPantalla>
        <p className="py-16 text-center text-[var(--sec)]">No tienes permisos para ninguna sección de ajustes.</p>
      </MarcoPantalla>
    );
  }

  return (
    <MarcoPantalla>
      <header className="flex items-center gap-2">
        <Icono nombre="ajustes" tamano={28} className="text-[var(--sec)]" aria-hidden />
        <p className="text-sm text-[var(--sec)]">Configuración de la sucursal y del sistema.</p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-6">
        <nav
          className="hidden flex-col gap-1 border border-[var(--linf)] bg-[var(--sup)] p-2 lg:flex lg:w-56 lg:shrink-0"
          aria-label="Secciones de ajustes"
        >
          {visibles.map((s) => (
            <BotonNav
              key={s.id}
              titulo={s.titulo}
              descripcion={s.descripcion}
              seleccionado={seccionEscritorio?.id === s.id}
              onClick={() => setActivaElegida(s.id)}
            />
          ))}
        </nav>

        {(() => {
          const idSeccion = movilAbierta ?? activaEscritorio;
          const seccionActiva = visibles.find((s) => s.id === idSeccion) ?? seccionEscritorio;
          const mostrarContenidoMovil = movilAbierta !== null;
          return (
            <>
              {!mostrarContenidoMovil ? (
                <ul className="divide-y divide-[var(--lin)] border border-[var(--linf)] bg-[var(--sup)] lg:hidden">
                  {visibles.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="flex min-h-[44px] w-full flex-col items-start gap-0.5 px-4 py-3 text-left"
                        onClick={() => setMovilAbierta(s.id)}
                      >
                        <span className="font-semibold text-[var(--txt)]">{s.titulo}</span>
                        <span className="text-sm text-[var(--sec)]">{s.descripcion}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div
                className={[
                  'min-w-0 flex-1 flex-col gap-3',
                  mostrarContenidoMovil ? 'flex' : 'hidden',
                  'lg:flex',
                ].join(' ')}
              >
                {mostrarContenidoMovil ? (
                  <Boton variante="fantasma" className="lg:hidden" onClick={() => setMovilAbierta(null)}>
                    Volver a secciones
                  </Boton>
                ) : null}
                {seccionActiva?.contenido}
              </div>
            </>
          );
        })()}
      </div>
    </MarcoPantalla>
  );
}

function BotonNav({
  titulo,
  descripcion,
  seleccionado,
  onClick,
}: {
  titulo: string;
  descripcion: string;
  seleccionado: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={[
        'min-h-[44px] rounded-[var(--radio-chico)] px-3 py-2 text-left text-sm transition-colors',
        seleccionado
          ? 'bg-[var(--ele)] font-semibold text-[var(--txt)]'
          : 'text-[var(--sec)] hover:bg-[var(--ele)] hover:text-[var(--txt)]',
      ].join(' ')}
      onClick={onClick}
      aria-current={seleccionado ? 'page' : undefined}
    >
      <span className="block font-semibold">{titulo}</span>
      <span className="block text-xs text-[var(--sec)]">{descripcion}</span>
    </button>
  );
}

function MarcoPantalla({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 lg:px-6 lg:py-[18px]">{children}</div>;
}