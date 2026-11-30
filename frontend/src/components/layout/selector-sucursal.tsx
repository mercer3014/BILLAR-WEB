'use client';

import { useState } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { DropdownMenu } from 'radix-ui';
import { Icono } from '@/components/ui/icono';
import { avisar } from '@/components/ui/dialogo';
import { useSesion } from '@/components/providers/contexto-sesion';
import { cambiarSucursal } from '@/services/auth.service';
import { CLASES_ITEM_MENU, CLASES_MENU } from '@/components/layout/clases-menu';

/**
 * Cambia la sucursal de la sesión y deja la lista al día sin recargar la página.
 * La usa la barra y el botón Entrar del tablero de sucursales.
 */
export async function aplicarCambioDeSucursal(queryClient: QueryClient, sucursalId: string): Promise<void> {
  const nuevoUsuario = await cambiarSucursal({ sucursalId });
  await queryClient.cancelQueries();
  void queryClient.resetQueries({ predicate: (consulta) => consulta.queryKey[0] !== 'auth' });
  queryClient.setQueryData(['auth', 'yo'], nuevoUsuario);
  await queryClient.invalidateQueries({ queryKey: ['auth'] });
}

/** Con una sola sucursal es texto; con varias, un menú para cambiar la sucursal de la sesión. */
export function SelectorSucursal() {
  const { usuario } = useSesion();
  const queryClient = useQueryClient();
  const [cambiando, setCambiando] = useState(false);

  const actualId = usuario.sucursal?.id ?? '';
  const nombre = usuario.sucursal?.nombre ?? 'Sin sucursal';
  const hayOtra = usuario.sucursalesDisponibles.some((s) => s.id !== actualId);

  if (!hayOtra) {
    return (
      <p className="flex min-h-[28px] min-w-0 max-w-full items-center gap-2 text-sm font-semibold sm:min-h-[44px]">
        <Icono nombre="tienda" tamano={18} className="shrink-0" />
        <span className="sr-only">Sucursal: </span>
        <span className="min-w-0 truncate">{nombre}</span>
      </p>
    );
  }

  const cambiar = async (sucursalId: string) => {
    if (sucursalId === actualId) return;
    setCambiando(true);
    try {
      await aplicarCambioDeSucursal(queryClient, sucursalId);
    } catch (err) {
      await avisar({
        titulo: 'No se cambió de sucursal',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setCambiando(false);
    }
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          disabled={cambiando}
          aria-busy={cambiando}
          aria-label={`Sucursal actual: ${nombre}. Cambiar de sucursal`}
          className="flex min-h-[44px] min-w-0 max-w-full items-center gap-2 border border-[var(--linf)] px-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Icono nombre="tienda" tamano={18} className="shrink-0" />
          <span className="min-w-0 max-w-[12rem] truncate">{nombre}</span>
          <Icono nombre="chevron-abajo" tamano={16} className="shrink-0 text-[var(--sec)]" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={4} collisionPadding={8} className={CLASES_MENU}>
          <DropdownMenu.Label className="etiqueta texto-secundario px-3 py-2">Cambiar de sucursal</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={actualId} onValueChange={(id) => void cambiar(id)}>
            {usuario.sucursalesDisponibles.map((sucursal) => (
              <DropdownMenu.RadioItem key={sucursal.id} value={sucursal.id} className={CLASES_ITEM_MENU}>
                <span className="flex min-w-0 flex-1 flex-col py-1">
                  <span className="truncate">{sucursal.nombre}</span>
                  <span className="truncate text-xs font-normal text-[var(--sec)]">{sucursal.rol}</span>
                </span>
                <DropdownMenu.ItemIndicator className="text-xs text-[var(--sec)]">Actual</DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
