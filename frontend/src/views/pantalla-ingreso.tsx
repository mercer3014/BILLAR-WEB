'use client';

import Image from 'next/image';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Boton } from '@/components/ui/boton';
import { Icono } from '@/components/ui/icono';
import { Insignia } from '@/components/ui/insignia';
import { textoPoliticaBloqueo } from '@/utils/texto-bloqueo';

const usuarios = [
  { id: 'mr', iniciales: 'MR', nombre: 'Mariela R.', rol: 'Cajera', color: '#f2b705' },
  { id: 'ja', iniciales: 'JA', nombre: 'Jorge A.', rol: 'Encargado', color: '#1f4fd8' },
  { id: 'ac', iniciales: 'AC', nombre: 'Alex C.', rol: 'Dueño', color: '#d7261e' },
  { id: 'cv', iniciales: 'CV', nombre: 'Carla V.', rol: 'Cajera', color: '#0f7a45' },
] as const;

const sucursales = [
  {
    id: 'centro',
    nombre: 'Sucursal Centro',
    detalle: '14 mesas · Av. Cañoto',
    color: '#2a3a4a',
    imagen: '/demo/sucursales/centro.webp',
  },
  {
    id: 'equi',
    nombre: 'Sucursal Equipetrol',
    detalle: '10 mesas · 4.º anillo',
    color: '#3a4a2a',
    imagen: '/demo/sucursales/equipetrol.webp',
  },
  {
    id: 'p3000',
    nombre: 'Sucursal Plan 3000',
    detalle: '8 mesas · Av. Paurito',
    color: '#4a3a2a',
    imagen: '/demo/sucursales/plan-3000.webp',
  },
] as const;

const MAX_PIN = 4;

export function PantallaIngreso() {
  const [usuarioId, setUsuarioId] = useState<(typeof usuarios)[number]['id']>('mr');
  const [sucursalId, setSucursalId] = useState<(typeof sucursales)[number]['id']>('centro');
  const [pin, setPin] = useState('');
  const [indiceActivo, setIndiceActivo] = useState(0);

  const agregarDigito = useCallback((d: string) => {
    setPin((prev) => (prev.length < MAX_PIN ? prev + d : prev));
    setIndiceActivo((i) => Math.min(i + 1, MAX_PIN - 1));
  }, []);

  const borrar = useCallback(() => {
    setPin((prev) => prev.slice(0, -1));
    setIndiceActivo((i) => Math.max(i - 1, 0));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        agregarDigito(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        borrar();
      } else if (e.key === 'Enter' && pin.length === MAX_PIN) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [agregarDigito, borrar, pin.length]);

  const fecha = new Date().toLocaleString('es-BO', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--bg)] lg:flex-row">
      <div
        className="relative hidden flex-1 flex-col justify-between overflow-hidden p-10 lg:flex lg:p-14"
        style={{ backgroundColor: '#1a2838' }}
        aria-hidden
      >
        <Image
          src="/demo/fondos/ingreso.webp"
          alt=""
          fill
          priority
          sizes="(max-width: 1024px) 0px, 55vw"
          className="object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.58)]" aria-hidden />
        <div className="relative z-[1] flex items-center gap-3">
          <Insignia numero="8" color="#0b0b0b" tamano="lg" />
          <span className="titulo-lg text-white">TACO</span>
          <span className="text-lg text-white/85">· El Junte</span>
        </div>
        <div className="relative z-[1] flex flex-col gap-4">
          <span className="etiqueta texto-acento">3 sucursales</span>
          <h1 className="titulo-xl text-white">
            Cada mesa.
            <br />
            Cada minuto.
          </h1>
          <p className="text-lg text-white/85">El reloj no se detiene.</p>
        </div>
      </div>

      <section className="flex w-full flex-col gap-6 border-[var(--linf)] bg-[var(--sup)] p-6 sm:p-10 lg:w-[min(700px,48%)] lg:shrink-0 lg:border-l lg:px-12 lg:py-11">
        <div className="flex flex-col gap-1">
          <span className="etiqueta texto-secundario">{fecha}</span>
          <h1 className="titulo-lg">¿Quién abre la caja?</h1>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5" role="group" aria-label="Elegir usuario">
          {usuarios.map((u) => {
            const activo = u.id === usuarioId;
            return (
              <button
                key={u.id}
                type="button"
                className={[
                  'flex min-h-[44px] flex-col items-center gap-2 px-2 py-3',
                  activo
                    ? 'border-2 border-[var(--txt)] bg-[var(--ele)]'
                    : 'border border-[var(--lin)] bg-[var(--bg)]',
                ].join(' ')}
                onClick={() => setUsuarioId(u.id)}
                aria-pressed={activo}
              >
                <Insignia numero={u.iniciales} color={u.color} tamano="lg" />
                <span className="text-sm font-semibold">{u.nombre}</span>
                <span className="text-xs text-[var(--sec)]">{u.rol}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="etiqueta texto-secundario">Sucursal</span>
          <div className="flex flex-col gap-2 sm:flex-row">
            {sucursales.map((s) => {
              const activo = s.id === sucursalId;
              return (
                <button
                  key={s.id}
                  type="button"
                  className={[
                    'flex min-h-[44px] flex-1 items-center border text-left',
                    activo
                      ? 'border-2 border-[var(--txt)] bg-[var(--ele)]'
                      : 'border border-[var(--lin)] bg-[var(--bg)]',
                  ].join(' ')}
                  onClick={() => setSucursalId(s.id)}
                  aria-pressed={activo}
                >
                  <div
                    className="relative hidden h-[72px] w-16 shrink-0 sm:block"
                    style={{ backgroundColor: s.color }}
                    aria-hidden
                  >
                    <Image
                      src={s.imagen}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5 px-2.5 py-2">
                    <b className="text-[13px]">{s.nombre}</b>
                    <span className="text-sm text-[var(--sec)]">{s.detalle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-6 sm:flex-row sm:gap-9">
          <div className="flex flex-1 flex-col gap-3">
            <span className="etiqueta texto-secundario">PIN</span>
            <div className="flex gap-2.5" role="group" aria-label="Dígitos del PIN">
              {Array.from({ length: MAX_PIN }, (_, i) => {
                const lleno = pin.length > i;
                const cursor = i === indiceActivo && pin.length < MAX_PIN;
                return (
                  <div
                    key={i}
                    className={[
                      'flex h-16 w-14 items-center justify-center border bg-[var(--bg)]',
                      cursor ? 'border-2 border-[var(--pano)]' : lleno ? 'border border-[var(--linf)]' : 'border border-[var(--linf)]',
                    ].join(' ')}
                  >
                    {lleno ? (
                      <b className="h-3.5 w-3.5 rounded-full bg-[var(--txt)]" aria-hidden />
                    ) : cursor ? (
                      <u className="h-7 w-0.5 bg-[var(--pano)] not-italic" aria-hidden />
                    ) : null}
                  </div>
                );
              })}
            </div>
            <p className="text-sm leading-snug text-[var(--sec)]">{textoPoliticaBloqueo()}</p>
            <Boton variante="primario" altoExtra className="w-full sm:w-auto">
              <Icono nombre="candado" tamano={20} className="text-[var(--bg)]" />
              Entrar
            </Boton>
            <p className="flex items-center gap-2 text-sm text-[var(--sec)]">
              <span className="inline-block h-2 w-2 bg-[var(--libre)] shadow-[0_0_0_3px_rgba(0,227,90,0.28)]" />
              En línea
            </p>
          </div>

          <div
            className="grid grid-cols-3 gap-2 self-start"
            style={{ gridTemplateColumns: 'repeat(3, minmax(72px, 1fr))' }}
            role="group"
            aria-label="Teclado numérico"
          >
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <Tecla key={d} onClick={() => agregarDigito(d)}>
                {d}
              </Tecla>
            ))}
            <Tecla onClick={borrar} aria-label="Borrar">
              <Icono nombre="borrar-pin" tamano={24} className="text-[var(--sec)]" />
            </Tecla>
            <Tecla onClick={() => agregarDigito('0')}>0</Tecla>
            <Tecla
              onClick={() => setIndiceActivo(MAX_PIN - 1)}
              className="bg-[var(--txt)] font-bold text-[var(--bg)]"
            >
              OK
            </Tecla>
          </div>
        </div>
      </section>
    </div>
  );
}

function Tecla({
  children,
  onClick,
  className = '',
  'aria-label': ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <button
      type="button"
      className={[
        'flex min-h-[54px] items-center justify-center border border-[var(--lin)] bg-[var(--ele)]',
        'cifras-lg font-medium',
        className,
      ].join(' ')}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}