'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { yo } from '@/services/auth.service';
import { ErrorApiCliente } from '@/services/api';
import { ProveedorSesion } from '@/components/providers/contexto-sesion';
import { LayoutOperacion } from '@/components/layout/layout-operacion';
import { enlacesOperacion } from '@/constants/enlaces-nav';

/** El título de la barra superior es la etiqueta del menú de la ruta actual. */
function tituloDesdeRuta(pathname: string): string {
  const enlace = enlacesOperacion.find(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`),
  );
  return enlace?.etiqueta ?? 'Operación';
}

type PropsProtegerOperacion = {
  children: ReactNode;
  pathname: string;
};

export function ProtegerOperacion({ children, pathname }: PropsProtegerOperacion) {
  const router = useRouter();
  const consulta = useQuery({
    queryKey: ['auth', 'yo'],
    queryFn: yo,
    // Solo una sesión rechazada (401) saca al usuario. Un corte de red o un reinicio del
    // servidor se reintenta sin perder la pantalla: el cajero no debe volver a iniciar sesión por eso.
    retry: (intentos, error) => !sinSesion(error) && intentos < 30,
    retryDelay: (intento) => Math.min(1000 * 2 ** intento, 5000),
    refetchOnWindowFocus: true,
  });
  const sesionRechazada = consulta.isError && sinSesion(consulta.error);

  useEffect(() => {
    if (sesionRechazada) {
      router.replace('/ingreso');
    }
  }, [sesionRechazada, router]);

  // Con la contraseña pendiente de cambiar, la API rechaza todo lo demás
  const debeCambiarClave = consulta.data?.usuario.debeCambiarClave === true;
  useEffect(() => {
    if (debeCambiarClave) router.replace('/cambiar-clave');
  }, [debeCambiarClave, router]);

  if (consulta.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[var(--sec)]">
        Cargando sesión…
      </div>
    );
  }

  if (sesionRechazada || debeCambiarClave) {
    return null;
  }

  // Sin datos y con error de red: aviso y reintento, sin mandar a la pantalla de ingreso
  if (!consulta.data) {
    return (
      <div
        className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[var(--bg)] px-6 text-center text-[var(--sec)]"
        role="status"
      >
        <p>Sin conexión con el servidor. Reintentando…</p>
        <button
          type="button"
          className="min-h-[44px] border border-[var(--linf)] px-4 text-sm font-semibold text-[var(--txt)] hover:bg-[var(--ele)]"
          onClick={() => void consulta.refetch()}
        >
          Reintentar ahora
        </button>
      </div>
    );
  }

  return (
    <ProveedorSesion usuario={consulta.data}>
      <LayoutOperacion
        titulo={tituloDesdeRuta(pathname)}
        claveContenido={consulta.data.sucursal?.id ?? 'sin-sucursal'}
      >
        {children}
      </LayoutOperacion>
    </ProveedorSesion>
  );
}
function sinSesion(error: unknown): boolean {
  return error instanceof ErrorApiCliente && error.status === 401;
}
