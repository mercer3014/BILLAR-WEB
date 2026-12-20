'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EVENTOS_CAJA,
  EVENTOS_RESERVAS,
  EVENTOS_SALON,
  PERMISOS_ENTRAR_ALERTAS,
  REFRESCO_ALERTAS_MS,
  tienePermiso,
  type Alerta,
  type UsuarioActual,
} from '@taco/shared';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useSesion } from '@/components/providers/contexto-sesion';
import { useTiempoReal } from '@/hooks/use-tiempo-real';
import { obtenerAlertas } from '@/services/alertas.service';

const EVENTOS = [
  EVENTOS_SALON.cambioMesa,
  EVENTOS_SALON.cambioGeneral,
  EVENTOS_CAJA.cambio,
  EVENTOS_RESERVAS.cambio,
] as const;

type ValorAlertas = {
  alertas: Alerta[];
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
  visible: boolean;
};

const ContextoAlertas = createContext<ValorAlertas | null>(null);

export function puedeVerAlertas(usuario: UsuarioActual): boolean {
  if (usuario.usuario.esPropietario) return true;
  return PERMISOS_ENTRAR_ALERTAS.some((codigo) => tienePermiso(usuario.permisos, codigo));
}

export function ProveedorAlertas({ children }: { children: ReactNode }) {
  const { usuario } = useSesion();
  const queryClient = useQueryClient();
  const visible = puedeVerAlertas(usuario);
  const sucursalId = usuario.sucursal?.id;
  const [abierto, setAbierto] = useState(false);

  const consulta = useQuery({
    queryKey: ['alertas', sucursalId],
    queryFn: () => obtenerAlertas(),
    enabled: visible && Boolean(sucursalId),
    refetchInterval: Math.max(REFRESCO_ALERTAS_MS, 60_000),
    staleTime: 30_000,
  });

  useTiempoReal(
    EVENTOS,
    () => {
      void queryClient.invalidateQueries({ queryKey: ['alertas'] });
      void queryClient.invalidateQueries({ queryKey: ['panel'] });
    },
    sucursalId,
  );

  const valor = useMemo<ValorAlertas>(
    () => ({
      alertas: consulta.data?.alertas ?? [],
      abierto,
      abrir: () => setAbierto(true),
      cerrar: () => setAbierto(false),
      visible,
    }),
    [consulta.data?.alertas, abierto, visible],
  );

  return <ContextoAlertas.Provider value={valor}>{children}</ContextoAlertas.Provider>;
}

export function useAlertas(): ValorAlertas {
  const ctx = useContext(ContextoAlertas);
  if (!ctx) throw new Error('useAlertas debe usarse dentro de ProveedorAlertas');
  return ctx;
}
