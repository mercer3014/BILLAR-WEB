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

/** Caja centrada; si el contenido no cabe (teléfono apaisado, zoom) se desplaza dentro del diálogo. */
const CLASES_CAJA = [
  'fixed left-1/2 top-1/2 z-50 flex -translate-x-1/2 -translate-y-1/2',
  'max-h-[calc(100dvh-2rem)] flex-col overflow-x-hidden overflow-y-auto overscroll-contain',
  'rounded-[var(--radio-dialogo)] border border-[var(--linf)] bg-[var(--sup)] shadow-[var(--sombra-dialogo)]',
].join(' ');
const CLASES_CONTENIDO = `${CLASES_CAJA} w-[min(100%-2rem,28rem)]`;
/** Para listas (productos, detalle de cobro) */
const CLASES_CONTENIDO_AMPLIO = `${CLASES_CAJA} w-[min(100%-2rem,36rem)]`;
/** Cobro en dos columnas (prototipo s6) */
const CLASES_CONTENIDO_EXTRA = `${CLASES_CAJA} w-[min(100%-2rem,52rem)]`;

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
          <header className="border-b border-[var(--lin)] px-7 py-5">
            <Dialog.Title className="titulo-lg">{solicitud.titulo}</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-[var(--sec)]">{solicitud.mensaje}</Dialog.Description>
          </header>
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--lin)] bg-[var(--ele)] px-7 py-4">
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
          <header className="border-b border-[var(--lin)] px-7 py-5">
            <Dialog.Title className="titulo-lg">{titulo}</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-[var(--sec)]">{mensaje}</Dialog.Description>
          </header>
          {children ? <div className="px-7 py-5">{children}</div> : null}
          {/* flex-wrap: en 360 px dos botones largos no caben en una línea y el segundo baja */}
          {acciones ? (
            <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--lin)] bg-[var(--ele)] px-7 py-4">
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