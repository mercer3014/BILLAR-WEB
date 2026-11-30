'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { DropdownMenu } from 'radix-ui';
import { avisar } from '@/components/ui/dialogo';
import { useSesion } from '@/components/providers/contexto-sesion';
import { salir } from '@/services/auth.service';
import { inicialesUsuario } from '@/utils/iniciales';
import { CLASES_ITEM_MENU, CLASES_MENU } from '@/components/layout/clases-menu';
import { DialogoRegistrarEquipo } from '@/components/layout/dialogo-registrar-equipo';

export function MenuUsuario() {
  const { usuario } = useSesion();
  const router = useRouter();
  const queryClient = useQueryClient();
  const disparador = useRef<HTMLButtonElement>(null);
  /** El diálogo se abre cuando el menú terminó de cerrarse, para que no se disputen el foco */
  const abrirRegistroAlCerrar = useRef(false);
  const [registrando, setRegistrando] = useState(false);

  const { nombre } = usuario.usuario;
  const puedeRegistrar =
    usuario.usuario.esPropietario || usuario.permisos['dispositivos.gestionar'] === 'true';

  const cerrarSesion = async () => {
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
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[var(--txt)] text-sm font-bold text-[var(--bg)]"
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
            onCloseAutoFocus={(e) => {
              if (!abrirRegistroAlCerrar.current) return;
              abrirRegistroAlCerrar.current = false;
              e.preventDefault();
              setRegistrando(true);
            }}
          >
            <DropdownMenu.Label className="flex flex-col px-3 py-2">
              <span className="truncate text-sm font-semibold">{nombre}</span>
              <span className="text-xs text-[var(--sec)]">{usuario.rol?.nombre ?? 'Usuario'}</span>
            </DropdownMenu.Label>
            {puedeRegistrar ? (
              <DropdownMenu.Item
                className={CLASES_ITEM_MENU}
                onSelect={() => {
                  abrirRegistroAlCerrar.current = true;
                }}
              >
                Registrar este equipo para PIN
              </DropdownMenu.Item>
            ) : null}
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

      <DialogoRegistrarEquipo
        abierto={registrando}
        sucursalNombre={usuario.sucursal?.nombre ?? 'Sin sucursal'}
        onCerrar={() => setRegistrando(false)}
        alDevolverFoco={() => disparador.current?.focus()}
      />
    </>
  );
}
