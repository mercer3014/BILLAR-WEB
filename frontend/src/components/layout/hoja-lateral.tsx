'use client';

import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { BotonIcono } from '@/components/ui/boton-icono';

type Props = {
  abierto: boolean;
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
};

/** Panel lateral en escritorio; en teléfono sube desde abajo. */
export function HojaLateral({ abierto, titulo, onCerrar, children }: Props) {
  return (
    <Dialog.Root open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[rgba(0,0,0,0.55)]" />
        <Dialog.Content
          className={[
            'fixed z-50 flex w-full min-w-0 max-w-full flex-col overflow-hidden border border-[var(--linf)] bg-[var(--sup)] shadow-[var(--sombra-dialogo)]',
            'max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[min(92dvh,640px)] max-sm:rounded-t-[var(--radio-dialogo)]',
            'sm:inset-y-0 sm:right-0 sm:w-[min(100%,28rem)] sm:border-l',
          ].join(' ')}
          aria-describedby={undefined}
        >
          <header className="flex min-h-[56px] shrink-0 items-center gap-2 border-b border-[var(--lin)] px-4">
            <Dialog.Title className="titulo-md min-w-0 flex-1 truncate">{titulo}</Dialog.Title>
            <BotonIcono icono="cancelar" etiqueta="Cerrar panel" onClick={onCerrar} />
          </header>
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}