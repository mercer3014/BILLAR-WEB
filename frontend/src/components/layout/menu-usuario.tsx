'use client';

import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { DropdownMenu } from 'radix-ui';
import { avisar, confirmarCerrarSesion } from '@/components/ui/dialogo';
import { useSesion } from '@/components/providers/contexto-sesion';
import { salir } from '@/services/auth.service';
import { inicialesUsuario } from '@/utils/iniciales';
import { CLASES_ITEM_MENU, CLASES_MENU } from '@/components/layout/clases-menu';

export function MenuUsuario() {
  const { usuario } = useSesion();
  const router = useRouter();
  const queryClient = useQueryClient();
  const disparador = useRef<HTMLButtonElement>(null);

  const { nombre } = usuario.usuario;

  const cerrarSesion = async () => {
    if (!(await confirmarCerrarSesion())) return;
    try {
      await salir();
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/ingreso');
    } catch (err) {
      await avisar({
        titulo: 'No se pudo salir',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            ref={disparador}
            type="button"
            aria-label={`Cuenta de ${nombre}`}
            className="flex h-9 w-9 items-center justify-center rounded-full [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 bg-[var(--txt)] text-xs font-bold text-[var(--bg)]"
          >
            {inicialesUsuario(nombre)}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            collisionPadding={8}
            className={CLASES_MENU}
          >
            <DropdownMenu.Label className="flex min-w-0 flex-col px-3 py-2">
              <span className="truncate text-sm font-semibold">{nombre}</span>
              <span className="truncate text-xs text-[var(--sec)]">{usuario.rol?.nombre ?? 'Usuario'}</span>
            </DropdownMenu.Label>
            {/* Quien entra solo con PIN no tiene contraseña que cambiar */}
            {usuario.usuario.correo ? (
              <DropdownMenu.Item className={CLASES_ITEM_MENU} onSelect={() => router.push('/cambiar-clave')}>
                Cambiar contraseña
              </DropdownMenu.Item>
            ) : null}
            <DropdownMenu.Separator className="h-px shrink-0 bg-[var(--lin)]" />
            <DropdownMenu.Item className={CLASES_ITEM_MENU} onSelect={() => void cerrarSesion()}>
              Salir
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

    </>
  );
}
