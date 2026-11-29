'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

export type TemaApp = 'oscuro' | 'claro';

const CLAVE_TEMA = 'taco-tema';
const EVENTO_TEMA = 'taco-cambio-tema';

interface ContextoTema {
  tema: TemaApp;
  alternar: () => void;
  fijar: (t: TemaApp) => void;
}

const ContextoTemaVacío = createContext<ContextoTema | null>(null);

function leerTemaInicial(): TemaApp {
  if (typeof window === 'undefined') return 'oscuro';
  try {
    const guardado = localStorage.getItem(CLAVE_TEMA);
    if (guardado === 'claro' || guardado === 'oscuro') return guardado;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro';
  } catch {
    return 'oscuro';
  }
}

function aplicarDom(tema: TemaApp) {
  if (typeof document === 'undefined') return;
  if (tema === 'claro') {
    document.documentElement.setAttribute('data-tema', 'claro');
  } else {
    document.documentElement.removeAttribute('data-tema');
  }
}

let temaEnMemoria: TemaApp | null = null;

function obtenerTema(): TemaApp {
  if (temaEnMemoria === null) {
    temaEnMemoria = leerTemaInicial();
    aplicarDom(temaEnMemoria);
  }
  return temaEnMemoria;
}

function suscribirTema(callback: () => void) {
  const onCustom = () => callback();
  const onStorage = (e: StorageEvent) => {
    if (e.key === CLAVE_TEMA) callback();
  };
  window.addEventListener(EVENTO_TEMA, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENTO_TEMA, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

function notificarCambioTema(t: TemaApp) {
  temaEnMemoria = t;
  aplicarDom(t);
  window.dispatchEvent(new Event(EVENTO_TEMA));
}

export function ProveedorTema({ children }: { children: ReactNode }) {
  const tema = useSyncExternalStore(suscribirTema, obtenerTema, () => 'oscuro' as TemaApp);

  const fijar = useCallback((t: TemaApp) => {
    try {
      localStorage.setItem(CLAVE_TEMA, t);
    } catch {
      /* almacenamiento no disponible */
    }
    notificarCambioTema(t);
  }, []);

  const alternar = useCallback(() => {
    fijar(tema === 'oscuro' ? 'claro' : 'oscuro');
  }, [fijar, tema]);

  useEffect(() => {
    aplicarDom(tema);
  }, [tema]);

  const valor = useMemo(() => ({ tema, alternar, fijar }), [tema, alternar, fijar]);

  return <ContextoTemaVacío.Provider value={valor}>{children}</ContextoTemaVacío.Provider>;
}

export function useTema(): ContextoTema {
  const ctx = useContext(ContextoTemaVacío);
  if (!ctx) {
    return {
      tema: 'oscuro',
      alternar: () => {},
      fijar: () => {},
    };
  }
  return ctx;
}