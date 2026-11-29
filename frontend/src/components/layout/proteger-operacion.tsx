'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { yo } from '@/services/auth.service';
import { ProveedorSesion } from '@/components/providers/contexto-sesion';
import { LayoutOperacion } from '@/components/layout/layout-operacion';

function tituloDesdeRuta(pathname: string): string {
  if (pathname.startsWith('/salon')) return 'Salón';
  return 'Operación';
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

  if (consulta.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-[var(--sec)]">
        Cargando sesión…
      </div>
    );
  }

  if (consulta.isError || !consulta.data) {
    return null;
  }

  return (
    <ProveedorSesion usuario={consulta.data}>
      <LayoutOperacion titulo={tituloDesdeRuta(pathname)}>{children}</LayoutOperacion>
    </ProveedorSesion>
  );
}