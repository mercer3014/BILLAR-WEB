'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ResumenSalon, UsuarioActual } from '@taco/shared';

export type MetricasBarra = ResumenSalon['metricas'];

type ContextoSesionValor = {
  usuario: UsuarioActual;
  metricas?: MetricasBarra;
  turno?: ResumenSalon['turno'];
  actualizarMetricas: (datos: Partial<Pick<ResumenSalon, 'metricas' | 'turno'>>) => void;
};

const ContextoSesion = createContext<ContextoSesionValor | null>(null);

export function ProveedorSesion({
  usuario,
  children,
}: {
  usuario: UsuarioActual;
  children: ReactNode;
}) {
  const [extra, setExtra] = useState<Partial<Pick<ResumenSalon, 'metricas' | 'turno'>>>({});

  const valor: ContextoSesionValor = {
    usuario,
    metricas: extra.metricas,
    turno: extra.turno,
    actualizarMetricas: setExtra,
  };

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}

export function useSesion(): ContextoSesionValor {
  const ctx = useContext(ContextoSesion);
  if (!ctx) throw new Error('useSesion debe usarse dentro de ProveedorSesion');
  return ctx;
}