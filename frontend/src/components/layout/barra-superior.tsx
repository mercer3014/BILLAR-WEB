'use client';

import { formatoHora } from '@/utils/fecha';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { CampoTexto } from '@/components/ui/campos';
import { Icono } from '@/components/ui/icono';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { confirmar, avisar } from '@/components/ui/dialogo';
import { useSesion } from '@/components/providers/contexto-sesion';
import { salir } from '@/services/auth.service';
import { registrarDispositivo } from '@/services/dispositivos.service';
import { formatoBs } from '@/utils/formato';

type PropsBarraSuperior = {
  titulo: string;
};

export function BarraSuperior({ titulo }: PropsBarraSuperior) {
  const { usuario, metricas, turno } = useSesion();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hora, setHora] = useState('');
  const [metricasExtraAbiertas, setMetricasExtraAbiertas] = useState(false);
  const [menuUsuario, setMenuUsuario] = useState(false);
  const [registrandoNombre, setRegistrandoNombre] = useState(false);
  const [nombreEquipo, setNombreEquipo] = useState('');

  const sucursalNombre = usuario.sucursal?.nombre ?? 'Sin sucursal';
  const iniciales = inicialesUsuario(usuario.usuario.nombre);
  const puedeRegistrar =
    usuario.usuario.esPropietario || usuario.permisos['dispositivos.gestionar'] === 'true';

  const porCobrar = metricas?.porCobrar ?? 0;
  const mesasEnUso = metricas?.mesasEnUso ?? 0;
  const mesasActivas = metricas?.mesasActivas ?? 0;
  const turnoTexto = turno
    ? `${turno.caja} · ${formatoHora(turno.abiertoEn)}`
    : 'Sin turno';

  useEffect(() => {
    const actualizar = () => {
      setHora(
        formatoHora(new Date()),
      );
    };
    actualizar();
    const id = setInterval(actualizar, 30_000);
    return () => clearInterval(id);
  }, []);

  const cerrarSesion = async () => {
    try {
      await salir();
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/ingreso');
    } catch (err) {
      await avisar({
        titulo: 'No se pudo salir',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const registrarEquipo = async () => {
    const nombre = nombreEquipo.trim();
    if (!nombre) {
      await avisar({ titulo: 'Nombre requerido', mensaje: 'Escribe un nombre para este equipo.' });
      return;
    }
    const ok = await confirmar({
      titulo: 'Registrar este equipo',
      mensaje: `¿Registrar «${nombre}» para ingreso con PIN en ${sucursalNombre}?`,
      confirmarTexto: 'Registrar',
    });
    if (!ok) return;
    try {
      await registrarDispositivo({ nombre, tipo: 'TABLET' });
      setRegistrandoNombre(false);
      setMenuUsuario(false);
      await avisar({
        titulo: 'Equipo registrado',
        mensaje: 'Este navegador ya puede mostrar la pantalla de ingreso con PIN.',
      });
    } catch (err) {
      await avisar({
        titulo: 'No se registró',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  return (
    <header className="relative z-[2] flex min-h-[64px] shrink-0 flex-wrap items-center gap-2 border-b border-[var(--lin)] bg-[var(--bg)] px-4 py-2 lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <h1 className="titulo-lg">{titulo}</h1>
        <button
          type="button"
          className="flex min-h-[44px] items-center gap-2 border border-[var(--linf)] px-2.5 text-sm font-semibold"
          aria-haspopup="listbox"
          aria-label={`Sucursal actual: ${sucursalNombre}`}
        >
          <Icono nombre="tienda" tamano={18} />
          <span className="max-w-[12rem] truncate">{sucursalNombre}</span>
          <Icono nombre="chevron-abajo" tamano={16} className="text-[var(--sec)]" />
        </button>
      </div>

      <div className="order-3 flex w-full min-w-0 flex-col gap-0 border-t border-[var(--lin)] pt-2 sm:border-0 sm:pt-0 lg:order-none lg:w-auto">
        <div className="flex w-full min-w-0 flex-wrap items-stretch gap-0 max-sm:gap-2 sm:flex-nowrap lg:border-0">
          <Metrica etiqueta="Por cobrar" valor={formatoBs(porCobrar)} destacado className="max-sm:flex-1" />
          <Metrica
            etiqueta="Mesas"
            valor={`${mesasEnUso} de ${mesasActivas} en uso`}
            className="max-sm:flex-1"
          />
          <Metrica etiqueta="Turno" valor={turnoTexto} secundario className="max-sm:hidden sm:flex" />
          <button
            type="button"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-[var(--linf)] px-2 text-sm font-semibold sm:hidden"
            aria-expanded={metricasExtraAbiertas}
            aria-controls="barra-metricas-extra"
            onClick={() => setMetricasExtraAbiertas((v) => !v)}
          >
            <Icono nombre="chevron-abajo" tamano={18} className={metricasExtraAbiertas ? 'rotate-180' : ''} />
            <span className="sr-only">Más métricas</span>
          </button>
        </div>
        {metricasExtraAbiertas ? (
          <div
            id="barra-metricas-extra"
            className="mt-2 grid grid-cols-1 gap-2 border-t border-[var(--lin)] pt-2 sm:hidden"
          >
            <Metrica etiqueta="Turno" valor={turnoTexto} secundario className="border-0 px-0" />
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            type="button"
            className="flex min-h-[44px] items-center gap-2 border border-[var(--linf)] px-2.5 text-sm font-semibold"
            aria-expanded={menuUsuario}
            aria-haspopup="menu"
            onClick={() => setMenuUsuario((v) => !v)}
          >
            <span className="flex h-9 w-9 items-center justify-center border border-[var(--linf)] bg-[var(--ele)] text-sm font-bold">
              {iniciales}
            </span>
            <span className="hidden max-w-[8rem] truncate sm:inline">{usuario.usuario.nombre}</span>
            <Icono nombre="chevron-abajo" tamano={16} className="text-[var(--sec)]" />
          </button>
          {menuUsuario ? (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+4px)] z-20 flex min-w-[14rem] flex-col border border-[var(--linf)] bg-[var(--sup)] py-1 shadow-[var(--sombra-dialogo)]"
            >
              <span className="px-3 py-2 text-xs text-[var(--sec)]">{usuario.rol?.nombre ?? 'Usuario'}</span>
              {puedeRegistrar && !registrandoNombre ? (
                <button
                  type="button"
                  role="menuitem"
                  className="min-h-[44px] px-3 text-left text-sm font-semibold hover:bg-[var(--ele)]"
                  onClick={() => setRegistrandoNombre(true)}
                >
                  Registrar este equipo para PIN
                </button>
              ) : null}
              {registrandoNombre ? (
                <div className="flex flex-col gap-2 border-t border-[var(--lin)] px-3 py-3">
                  <CampoTexto etiqueta="Nombre del equipo" valor={nombreEquipo} onCambio={setNombreEquipo} />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="min-h-[44px] flex-1 border border-[var(--linf)] text-sm font-semibold"
                      onClick={() => setRegistrandoNombre(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="min-h-[44px] flex-1 bg-[var(--txt)] text-sm font-bold text-[var(--bg)]"
                      onClick={() => void registrarEquipo()}
                    >
                      Confirmar
                    </button>
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                role="menuitem"
                className="min-h-[44px] border-t border-[var(--lin)] px-3 text-left text-sm font-semibold hover:bg-[var(--ele)]"
                onClick={() => void cerrarSesion()}
              >
                Salir
              </button>
            </div>
          ) : null}
        </div>
        <InterruptorTema />
        <time className="cifras-md hidden pl-2 sm:block" dateTime={hora}>
          {hora}
        </time>
      </div>
    </header>
  );
}

function inicialesUsuario(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0] ?? ''}${partes[1]![0] ?? ''}`.toUpperCase();
}

function Metrica({
  etiqueta,
  valor,
  destacado,
  secundario,
  className = '',
}: {
  etiqueta: string;
  valor: string;
  destacado?: boolean;
  secundario?: boolean;
  className?: string;
}) {
  return (
    <div
      className={[
        'flex min-w-0 flex-col gap-0 border-l border-[var(--lin)] px-4 first:border-0 max-sm:border-0 max-sm:px-2',
        className,
      ].join(' ')}
    >
      <span className="etiqueta texto-secundario">{etiqueta}</span>
      <span
        className={[
          'cifras-md text-[17px]',
          destacado ? 'texto-acento' : '',
          secundario ? 'text-[var(--sec)]' : '',
        ].join(' ')}
      >
        {valor}
      </span>
    </div>
  );
}