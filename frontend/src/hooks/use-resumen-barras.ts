'use client';

import { usePathname } from 'next/navigation';
import type { ResumenSalon } from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { useResumenSalon } from '@/hooks/use-resumen-salon';

/**
 * Cifras para las barras de navegación: reales y de la sucursal de la sesión, o nada.
 * `sondear` lo usa una sola barra: fuera del salón no hay tiempo real y se consulta cada 30 s.
 */
export function useResumenBarras({ sondear = false } = {}): ResumenSalon | undefined {
  const { usuario } = useSesion();
  const enSalon = usePathname() === '/salon';
  const { data } = useResumenSalon({
    enabled: Boolean(usuario.sucursal),
    refetchInterval: sondear && !enSalon ? 30_000 : false,
  });
  return data && data.sucursal.id === usuario.sucursal?.id ? data : undefined;
}
