'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { UsuarioActual } from '@taco/shared';

type ContextoSesionValor = {
  usuario: UsuarioActual;
};

const ContextoSesion = createContext<ContextoSesionValor | null>(null);

export function ProveedorSesion({
  usuario,
  children,
}: {
  usuario: UsuarioActual;
  children: ReactNode;
}) {
  const valor = useMemo<ContextoSesionValor>(() => ({ usuario }), [usuario]);

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}

export function useSesion(): ContextoSesionValor {
  const ctx = useContext(ContextoSesion);
  if (!ctx) throw new Error('useSesion debe usarse dentro de ProveedorSesion');
  return ctx;
}
