'use client';

import { memo } from 'react';
import type { MesaSalon } from '@taco/shared';
import type { AlAccionarMesa, PermisosMesa } from '@/components/salon/acciones-mesa';
import { TarjetaMesa } from '@/components/salon/tarjeta-mesa';
import { useAhoraServidor } from '@/hooks/use-ahora-servidor';

/**
 * Tarjeta de mesa memorizada con su propio reloj: la pantalla no se redibuja con el paso del tiempo,
 * y cada mesa con partida lo hace solo cuando cambia su minuto cobrable.
 */
export const TarjetaMesaViva = memo(function TarjetaMesaViva({
  mesa,
  desfaseMs,
  permisos,
  ocupado,
  onAccion,
}: {
  mesa: MesaSalon;
  desfaseMs: number;
  permisos: PermisosMesa;
  ocupado: boolean;
  onAccion: AlAccionarMesa;
}) {
  const ahora = useAhoraServidor(mesa.partida, desfaseMs);
  return <TarjetaMesa mesa={mesa} ahora={ahora} permisos={permisos} ocupado={ocupado} onAccion={onAccion} />;
});
