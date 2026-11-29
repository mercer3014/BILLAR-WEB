'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { yo } from '@/services/auth.service';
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
    retry: false,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (consulta.isError) {
      router.replace('/ingreso');
    }
  }, [consulta.isError, router]);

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

  if (consulta.isError || !consulta.data || debeCambiarClave) {
    return null;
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