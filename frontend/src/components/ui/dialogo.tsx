'use client';

import { Dialog } from 'radix-ui';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Boton } from '@/components/ui/boton';
import { CamposCompactos } from '@/components/ui/campo';

export type OpcionesDialogo = {
  titulo: string;
  mensaje: string;
  confirmarTexto?: string;
  cancelarTexto?: string;
};

type Solicitud = OpcionesDialogo & {
  tipo: 'confirmar' | 'avisar';
  resolve: (v: boolean) => void;
};

/** Caja centrada; encabezado y pie fijos, solo el cuerpo se desplaza si la ventana es muy baja. */
const CLASES_CAJA = [
  'fixed left-1/2 top-1/2 z-50 flex -translate-x-1/2 -translate-y-1/2',
  'max-h-[calc(100dvh-2rem)] flex-col overflow-hidden',
  'rounded-[var(--radio-dialogo)] border border-[var(--linf)] bg-[var(--sup)] shadow-[var(--sombra-dialogo)]',
].join(' ');
const CLASES_CONTENIDO = `${CLASES_CAJA} w-[min(100%-2rem,30rem)]`;
/** Para formularios con grillas de 2–3 columnas */
const CLASES_CONTENIDO_AMPLIO = `${CLASES_CAJA} w-[min(100%-2rem,46rem)]`;
/** Para formularios densos y cobro en dos columnas (~900 px) */
const CLASES_CONTENIDO_EXTRA = `${CLASES_CAJA} w-[min(100%-2rem,56rem)]`;

const ColaDialogo = createContext<{
  encolar: (s: Solicitud) => void;
} | null>(null);

let encolarGlobal: ((s: Solicitud) => void) | null = null;

export function confirmar(opciones: OpcionesDialogo): Promise<boolean> {
  return new Promise((resolve) => {
    const s: Solicitud = { ...opciones, tipo: 'confirmar', resolve };
    if (encolarGlobal) encolarGlobal(s);
  });
}

export function avisar(opciones: Omit<OpcionesDialogo, 'cancelarTexto'>): Promise<void> {
  return new Promise((resolve) => {
    const s: Solicitud = {
      ...opciones,
      tipo: 'avisar',
      resolve: (ok) => {
        resolve();
        void ok;
      },
    };
    if (encolarGlobal) encolarGlobal(s);
  });
}

export function ProveedorDialogo({ children }: { children: ReactNode }) {
  const [cola, setCola] = useState<Solicitud[]>([]);
  const activo = cola[0] ?? null;

  const encolar = useCallback((s: Solicitud) => {
    setCola((prev) => [...prev, s]);
  }, []);

  const cerrar = useCallback((resultado: boolean) => {
    setCola((prev) => {
      const [primero, ...resto] = prev;
      primero?.resolve(resultado);
      return resto;
    });
  }, []);

  useEffect(() => {
    encolarGlobal = encolar;
    return () => {
      encolarGlobal = null;
    };
  }, [encolar]);

  return (
    <ColaDialogo.Provider value={{ encolar }}>
      {children}
      {activo ? (
        <DialogoActivo solicitud={activo} onCerrar={cerrar} />
      ) : null}
    </ColaDialogo.Provider>
  );
}

function DialogoActivo({
  solicitud,
  onCerrar,
}: {
  solicitud: Solicitud;
  onCerrar: (ok: boolean) => void;
}) {
  const refCancelar = useRef<HTMLButtonElement>(null);

  return (
    <Dialog.Root open onOpenChange={(abierto) => !abierto && onCerrar(false)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[rgba(0,0,0,0.72)]" />
        <Dialog.Content
          className={CLASES_CONTENIDO}
          onOpenAutoFocus={(e) => {
            if (solicitud.tipo !== 'confirmar') return;
            e.preventDefault();
            refCancelar.current?.focus();
          }}
        >
          <header className="shrink-0 border-b border-[var(--lin)] px-5 py-3.5">
            <Dialog.Title className="titulo-md leading-tight">{solicitud.titulo}</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-[var(--sec)]">{solicitud.mensaje}</Dialog.Description>
          </header>
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[var(--lin)] bg-[var(--ele)] px-5 py-3">
            {solicitud.tipo === 'confirmar' ? (
              <>
                <Boton ref={refCancelar} variante="fantasma" onClick={() => onCerrar(false)}>
                  {solicitud.cancelarTexto ?? 'Cancelar'}
                </Boton>
                <Boton variante="primario" onClick={() => onCerrar(true)}>
                  {solicitud.confirmarTexto ?? 'Confirmar'}
                </Boton>
              </>
            ) : (
              <Boton variante="primario" onClick={() => onCerrar(true)}>
                {solicitud.confirmarTexto ?? 'Entendido'}
              </Boton>
            )}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Diálogo declarativo opcional para uso local */
export function Dialogo({
  abierto,
  titulo,
  mensaje,
  onCerrar,
  acciones,
  children,
  alDevolverFoco,
  amplio = false,
  extraAncho = false,
}: {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  onCerrar: () => void;
  acciones?: ReactNode;
  /** Cuerpo del diálogo (por ejemplo, un formulario) */
  children?: ReactNode;
  /** Para devolver el foco a un control concreto al cerrar (si quien abrió ya no existe) */
  alDevolverFoco?: () => void;
  amplio?: boolean;
  /** Diálogo ancho (cobro de mesa) */
  extraAncho?: boolean;
}) {
  const ancho = extraAncho ? CLASES_CONTENIDO_EXTRA : amplio ? CLASES_CONTENIDO_AMPLIO : CLASES_CONTENIDO;
  return (
    <Dialog.Root open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[rgba(0,0,0,0.72)]" />
        <Dialog.Content
          className={ancho}
          onCloseAutoFocus={(e) => {
            if (!alDevolverFoco) return;
            e.preventDefault();
            alDevolverFoco();
          }}
        >
          <header className="shrink-0 border-b border-[var(--lin)] px-5 py-3">
            <Dialog.Title className="titulo-md leading-tight">{titulo}</Dialog.Title>
            <Dialog.Description className="mt-0.5 text-xs text-[var(--sec)]">{mensaje}</Dialog.Description>
          </header>
          {children ? (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-3.5">
              <CamposCompactos>{children}</CamposCompactos>
            </div>
          ) : null}
          {/* flex-wrap: en 360 px dos botones largos no caben en una línea y el segundo baja */}
          {acciones ? (
            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[var(--lin)] bg-[var(--ele)] px-5 py-3">
              {acciones}
            </footer>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function useEncolarDialogo() {
  return useContext(ColaDialogo);
}