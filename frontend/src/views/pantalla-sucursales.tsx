'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ResumenSucursal } from '@taco/shared';
import { MenuUsuario } from '@/components/layout/menu-usuario';
import { aplicarCambioDeSucursal } from '@/components/layout/selector-sucursal';
import { useSesion } from '@/components/providers/contexto-sesion';
import { AsistenteNuevaSucursal, DialogoSucursal, type ModoDialogo } from '@/components/sucursales/dialogos-sucursal';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { CampoTexto } from '@/components/ui/campos';
import { avisar, confirmar } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { Insignia } from '@/components/ui/insignia';
import { desactivarSucursal, listarSucursales } from '@/services/sucursales.service';
import { formatoBs } from '@/utils/formato';

const CLAVE_LISTADO = ['sucursales', 'lobby'] as const;
const CLAVE_VISTA = 'taco.vista-sucursales';

type Vista = 'lista' | 'grilla';

/** Lo que muestra cada sucursal del lobby; el dueño ve además el resumen en vivo. */
type Fila = {
  id: string;
  codigo: string;
  nombre: string;
  ciudad: string | null;
  direccion: string | null;
  telefono: string | null;
  rol: string | null;
  resumen: ResumenSucursal | null;
};

/* Preferencia de vista guardada en el equipo (lista o cuadrícula). */
const oyentesVista = new Set<() => void>();
function leerVista(): Vista {
  return localStorage.getItem(CLAVE_VISTA) === 'grilla' ? 'grilla' : 'lista';
}
function guardarVista(v: Vista) {
  localStorage.setItem(CLAVE_VISTA, v);
  oyentesVista.forEach((f) => f());
}
function suscribirVista(f: () => void) {
  oyentesVista.add(f);
  return () => oyentesVista.delete(f);
}

/**
 * Lobby de sucursales: la pantalla «fuera» de la sucursal (como el Lobby del sistema contable SIFT).
 * Aquí se elige con qué sucursal trabajar; el dueño además crea, edita y desactiva sucursales.
 * Dentro de la sucursal, el menú lateral lleva de vuelta aquí con «Cambiar sucursal».
 */
export function PantallaSucursales() {
  const { usuario } = useSesion();
  const router = useRouter();
  const queryClient = useQueryClient();
  const esDueno = usuario.usuario.esPropietario;
  const actualId = usuario.sucursal?.id ?? '';

  const consulta = useQuery({ queryKey: CLAVE_LISTADO, queryFn: listarSucursales, enabled: esDueno });
  const vista = useSyncExternalStore(suscribirVista, leerVista, () => 'lista' as Vista);
  const [busqueda, setBusqueda] = useState('');
  const [entrandoId, setEntrandoId] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<ModoDialogo | null>(null);

  const filas = useMemo<Fila[]>(() => {
    if (esDueno && consulta.data) {
      return consulta.data.sucursales.map((s) => ({
        id: s.id,
        codigo: s.codigo,
        nombre: s.nombre,
        ciudad: s.ciudad,
        direccion: s.direccion,
        telefono: s.telefono,
        rol: null,
        resumen: s,
      }));
    }
    return usuario.sucursalesDisponibles.map((s) => ({
      id: s.id,
      codigo: s.codigo,
      nombre: s.nombre,
      ciudad: null,
      direccion: null,
      telefono: null,
      rol: s.rol,
      resumen: null,
    }));
  }, [esDueno, consulta.data, usuario.sucursalesDisponibles]);

  const filtradas = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    if (!t) return filas;
    return filas.filter((f) =>
      [f.nombre, f.codigo, f.ciudad ?? '', f.direccion ?? ''].some((v) => v.toLowerCase().includes(t)),
    );
  }, [filas, busqueda]);

  // Con una sola sucursal y sin poder crear otras, no hay nada que elegir: entra directo.
  const unicaSinOpciones = !esDueno && usuario.sucursalesDisponibles.length <= 1;
  useEffect(() => {
    if (unicaSinOpciones) router.replace('/salon');
  }, [unicaSinOpciones, router]);

  const entrar = async (id: string) => {
    if (entrandoId) return;
    setEntrandoId(id);
    try {
      if (id !== actualId) await aplicarCambioDeSucursal(queryClient, id);
      router.push('/salon');
    } catch (err) {
      setEntrandoId(null);
      await avisar({
        titulo: 'No se pudo entrar a la sucursal',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const refrescar = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: CLAVE_LISTADO }),
      queryClient.invalidateQueries({ queryKey: ['auth', 'yo'] }),
    ]);
  };

  const desactivar = async (f: Fila) => {
    if (filas.length <= 1) {
      await avisar({
        titulo: 'No se puede desactivar',
        mensaje: 'Es la única sucursal activa. Crea otra antes de desactivar esta.',
        variante: 'advertencia',
      });
      return;
    }
    const ok = await confirmar({
      titulo: '¿Desactivar esta sucursal?',
      mensaje: `«${f.nombre}» dejará de operar y no aparecerá para ningún usuario. Sus ventas, caja y mesas se conservan en el historial.`,
      confirmarTexto: 'Desactivar sucursal',
    });
    if (!ok) return;
    try {
      await desactivarSucursal(f.id);
      if (f.id === actualId) {
        const otra = filas.find((x) => x.id !== f.id);
        if (otra) await aplicarCambioDeSucursal(queryClient, otra.id);
      }
      await refrescar();
      await avisar({ titulo: 'Sucursal desactivada', mensaje: `«${f.nombre}» ya no está activa.` });
    } catch (err) {
      await avisar({ titulo: 'No se desactivó', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    }
  };

  const nombre = usuario.usuario.nombre;
  const iniciales =
    nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?';
  const cargando = esDueno && consulta.isPending;

  if (unicaSinOpciones) return null;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg)] text-[var(--txt)]">
      {/* Barra superior del lobby: sin menú de operación porque todavía no se eligió sucursal */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--lin)] bg-[var(--sup)] px-4 py-2.5 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Insignia numero="8" color="#0b0b0b" tamano="md" />
          <div className="min-w-0 leading-tight">
            <p className="font-extrabold tracking-wide">TACO</p>
            <p className="truncate text-xs text-[var(--sec)]">Lobby de sucursales</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <InterruptorTema />
          <MenuUsuario />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
        {/* Bienvenida */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radio-dialogo)] border border-[var(--lin)] bg-[var(--sup)] px-5 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
          <div className="flex min-w-0 items-center gap-4">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--neon)_14%,transparent)] text-lg font-extrabold text-[var(--neon)] ring-2 ring-[color-mix(in_srgb,var(--neon)_25%,transparent)]"
              aria-hidden
            >
              {iniciales}
            </span>
            <div className="min-w-0">
              <h1 className="titulo-md truncate">Bienvenido, {nombre.split(/\s+/)[0]}</h1>
              <span className="mt-1 inline-block rounded-full bg-[color-mix(in_srgb,var(--neon)_14%,transparent)] px-2.5 py-0.5 text-xs font-bold text-[var(--neon)]">
                {usuario.rol?.nombre ?? (esDueno ? 'Dueño' : 'Usuario')}
              </span>
            </div>
          </div>
          <p className="text-sm italic text-[var(--sec)]">Selecciona la sucursal con la que deseas trabajar</p>
        </section>

        {/* Buscador, contador, vista y alta */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1 sm:max-w-[28rem]">
            <CampoTexto
              etiqueta="Buscar sucursal por nombre, código o ciudad"
              buscador
              placeholder="Buscar por nombre, código o ciudad…"
              valor={busqueda}
              onCambio={setBusqueda}
              autoComplete="off"
            />
          </div>
          <span className="rounded-full bg-[color-mix(in_srgb,var(--neon)_10%,transparent)] px-3.5 py-1.5 text-xs font-bold text-[var(--neon)]">
            {filtradas.length === filas.length
              ? `${filas.length} ${filas.length === 1 ? 'sucursal disponible' : 'sucursales disponibles'}`
              : `${filtradas.length} de ${filas.length} sucursales`}
          </span>
          <div className="flex overflow-hidden rounded-[var(--radio-chico)] border border-[var(--linf)]" role="group" aria-label="Vista">
            {(
              [
                ['lista', 'lista', 'Vista de lista'],
                ['grilla', 'grilla', 'Vista de cuadrícula'],
              ] as const
            ).map(([id, icono, etiqueta]) => (
              <button
                key={id}
                type="button"
                aria-pressed={vista === id}
                aria-label={etiqueta}
                title={etiqueta}
                onClick={() => guardarVista(id)}
                className={[
                  'flex min-h-10 min-w-11 cursor-pointer items-center justify-center border-l border-[var(--linf)] transition-colors first:border-l-0',
                  vista === id ? 'bg-[var(--txt)] text-[var(--bg)] [&_svg_*]:!stroke-current' : 'text-[var(--sec)] hover:bg-[var(--ele)]',
                ].join(' ')}
              >
                <Icono nombre={icono} tamano={18} />
              </button>
            ))}
          </div>
          {esDueno ? (
            <Boton variante="primario" className="!min-h-10 sm:ml-auto" onClick={() => setCreando(true)}>
              <Icono nombre="mas" tamano={18} />
              Nueva sucursal
            </Boton>
          ) : null}
        </div>

        {/* Sucursales */}
        {cargando ? (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Cargando sucursales">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[68px] animate-pulse rounded-[var(--radio-dialogo)] border border-[var(--lin)] bg-[var(--sup)]" />
            ))}
          </div>
        ) : consulta.isError ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-sm text-[var(--sec)]">{consulta.error.message}</p>
            <Boton onClick={() => void consulta.refetch()}>Reintentar</Boton>
          </div>
        ) : filtradas.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <span className="text-[var(--linf)]">
              <Icono nombre="tienda" tamano={48} />
            </span>
            <p className="font-semibold">
              {busqueda ? 'No se encontraron sucursales con esa búsqueda' : 'No tienes sucursales disponibles'}
            </p>
            <p className="text-sm text-[var(--sec)]">
              {busqueda ? 'Prueba con otro nombre o código.' : 'Pide al dueño que te asigne una sucursal.'}
            </p>
          </div>
        ) : vista === 'grilla' ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtradas.map((f) => (
              <li key={f.id}>
                <TarjetaGrilla
                  fila={f}
                  actual={f.id === actualId}
                  entrando={entrandoId === f.id}
                  esDueno={esDueno}
                  onEntrar={() => void entrar(f.id)}
                  onEditar={() => f.resumen && setEditando({ tipo: 'editar', sucursal: f.resumen })}
                  onDesactivar={() => void desactivar(f)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="flex flex-col gap-2">
            {filtradas.map((f) => (
              <li key={f.id}>
                <FilaLista
                  fila={f}
                  actual={f.id === actualId}
                  entrando={entrandoId === f.id}
                  esDueno={esDueno}
                  onEntrar={() => void entrar(f.id)}
                  onEditar={() => f.resumen && setEditando({ tipo: 'editar', sucursal: f.resumen })}
                  onDesactivar={() => void desactivar(f)}
                />
              </li>
            ))}
          </ul>
        )}
      </main>

      {creando ? (
        <AsistenteNuevaSucursal
          onCerrar={() => setCreando(false)}
          onCreada={() => void refrescar()}
          onEntrar={(id) => {
            setCreando(false);
            void entrar(id);
          }}
        />
      ) : null}
      {editando ? (
        <DialogoSucursal
          modo={editando}
          onCerrar={() => setEditando(null)}
          onGuardada={async () => {
            setEditando(null);
            await refrescar();
          }}
        />
      ) : null}
    </div>
  );
}

type PropsSucursal = {
  fila: Fila;
  actual: boolean;
  entrando: boolean;
  esDueno: boolean;
  onEntrar: () => void;
  onEditar: () => void;
  onDesactivar: () => void;
};

function IconoSucursal({ grande = false }: { grande?: boolean }) {
  return (
    <span
      className={[
        'flex shrink-0 items-center justify-center rounded-[var(--radio-dialogo)] bg-[color-mix(in_srgb,var(--neon)_12%,transparent)] text-[var(--neon)]',
        grande ? 'h-12 w-12' : 'h-10 w-10',
      ].join(' ')}
      aria-hidden
    >
      <Icono nombre="tienda" tamano={grande ? 24 : 20} />
    </span>
  );
}

function MarcaActual() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--neon)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--bg)]">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
        <path d="M20 6L9 17l-5-5" />
      </svg>
      Actual
    </span>
  );
}

function AccionesDueno({ fila, onEditar, onDesactivar }: Pick<PropsSucursal, 'fila' | 'onEditar' | 'onDesactivar'>) {
  return (
    <span className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
      <BotonIcono icono="lapiz" etiqueta={`Editar ${fila.nombre}`} onClick={onEditar} />
      <BotonIcono icono="basurero" etiqueta={`Desactivar ${fila.nombre}`} peligro onClick={onDesactivar} />
    </span>
  );
}

function FilaLista({ fila, actual, entrando, esDueno, onEntrar, onEditar, onDesactivar }: PropsSucursal) {
  const r = fila.resumen;
  const detalle = [fila.codigo, fila.ciudad, fila.direccion].filter(Boolean).join(' · ');
  return (
    <article
      className={[
        'group flex cursor-pointer flex-wrap items-center gap-3 rounded-[var(--radio-dialogo)] border bg-[var(--sup)] px-4 py-3 transition-[border-color,box-shadow] duration-150 sm:flex-nowrap',
        actual
          ? 'border-[var(--neon)] shadow-[0_2px_10px_color-mix(in_srgb,var(--neon)_18%,transparent)]'
          : 'border-[var(--lin)] hover:border-[var(--linf)] hover:shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
      ].join(' ')}
      onClick={onEntrar}
    >
      <IconoSucursal />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{fila.nombre}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-[var(--sec)]">
          <span className="truncate">{detalle || fila.rol}</span>
          {r ? (
            <>
              <span>
                Hoy <strong className="tabular-nums text-[var(--txt)]">{formatoBs(r.ventasHoy)}</strong>
              </span>
              <span>
                Mesas <strong className="tabular-nums text-[var(--txt)]">{r.mesasEnUso}/{r.mesasTotal}</strong>
              </span>
              <EstadoCaja abierta={Boolean(r.cajaAbierta)} />
            </>
          ) : null}
        </p>
      </div>
      {actual ? <MarcaActual /> : null}
      {esDueno && r ? <AccionesDueno fila={fila} onEditar={onEditar} onDesactivar={onDesactivar} /> : null}
      <Boton
        variante={actual ? 'acento' : 'primario'}
        className="!min-h-10 !px-4 max-sm:w-full"
        disabled={entrando}
        aria-busy={entrando}
        onClick={(e) => {
          e.stopPropagation();
          onEntrar();
        }}
      >
        {entrando ? 'Entrando…' : actual ? 'Continuar' : 'Seleccionar'}
        <Icono nombre="chevron-abajo" tamano={16} className="-rotate-90" />
      </Boton>
    </article>
  );
}

function TarjetaGrilla({ fila, actual, entrando, esDueno, onEntrar, onEditar, onDesactivar }: PropsSucursal) {
  const r = fila.resumen;
  const datos: [string, string][] = [
    ['Código', fila.codigo],
    ['Ciudad', fila.ciudad ?? '—'],
    ...(r
      ? ([
          ['Ventas hoy', formatoBs(r.ventasHoy)],
          ['Mesas en uso', `${r.mesasEnUso} de ${r.mesasTotal}`],
        ] as [string, string][])
      : ([['Tu rol', fila.rol ?? '—']] as [string, string][])),
  ];
  return (
    <article
      className={[
        'relative flex h-full cursor-pointer flex-col rounded-[var(--radio-dialogo)] border bg-[var(--sup)] p-5 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5',
        actual
          ? 'border-[var(--neon)] shadow-[0_4px_16px_color-mix(in_srgb,var(--neon)_20%,transparent)]'
          : 'border-[var(--lin)] hover:border-[var(--linf)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.1)]',
      ].join(' ')}
      onClick={onEntrar}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <IconoSucursal grande />
        <div className="flex items-center gap-1">
          {actual ? <MarcaActual /> : null}
          {esDueno && r ? <AccionesDueno fila={fila} onEditar={onEditar} onDesactivar={onDesactivar} /> : null}
        </div>
      </div>
      <h2 className="mb-1 text-base font-bold leading-snug">{fila.nombre}</h2>
      {fila.direccion ? <p className="mb-3 truncate text-xs text-[var(--sec)]">{fila.direccion}</p> : <div className="mb-3" />}
      <dl className="mb-4 grid grid-cols-2 gap-2">
        {datos.map(([etq, val]) => (
          <div key={etq} className="min-w-0">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-[var(--sec)]">{etq}</dt>
            <dd className="truncate text-sm font-medium tabular-nums">{val}</dd>
          </div>
        ))}
      </dl>
      {r ? (
        <p className="mb-4 text-xs">
          <EstadoCaja abierta={Boolean(r.cajaAbierta)} detalle={r.cajaAbierta ? `${r.cajaAbierta.cajero}` : null} />
        </p>
      ) : null}
      <Boton
        variante={actual ? 'acento' : 'primario'}
        className="mt-auto w-full"
        disabled={entrando}
        aria-busy={entrando}
        onClick={(e) => {
          e.stopPropagation();
          onEntrar();
        }}
      >
        {entrando ? 'Entrando…' : actual ? 'Continuar con esta sucursal' : 'Trabajar con esta sucursal'}
        <Icono nombre="chevron-abajo" tamano={16} className="-rotate-90" />
      </Boton>
    </article>
  );
}

function EstadoCaja({ abierta, detalle = null }: { abierta: boolean; detalle?: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: abierta ? 'var(--libre)' : 'var(--linf)' }} aria-hidden />
      <span className={abierta ? 'font-semibold text-[var(--txt)]' : 'text-[var(--sec)]'}>
        Caja {abierta ? 'abierta' : 'cerrada'}
        {detalle ? ` · ${detalle}` : ''}
      </span>
    </span>
  );
}
