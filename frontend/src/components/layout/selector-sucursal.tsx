'use client';

import Link from 'next/link';
import type { QueryClient } from '@tanstack/react-query';
import { Icono } from '@/components/ui/icono';
import { useSesion } from '@/components/providers/contexto-sesion';
import { cambiarSucursal } from '@/services/auth.service';

/**
 * Cambia la sucursal de la sesión y deja la lista al día sin recargar la página.
 * La usa el lobby de sucursales al elegir con cuál trabajar.
 */
export async function aplicarCambioDeSucursal(queryClient: QueryClient, sucursalId: string): Promise<void> {
  const nuevoUsuario = await cambiarSucursal({ sucursalId });
  await queryClient.cancelQueries();
  void queryClient.resetQueries({ predicate: (consulta) => consulta.queryKey[0] !== 'auth' });
  queryClient.setQueryData(['auth', 'yo'], nuevoUsuario);
  await queryClient.invalidateQueries({ queryKey: ['auth'] });
}

/**
 * Sucursal de la sesión en la barra superior. Si hay otras (o es el dueño, que puede crear más),
 * lleva al lobby de sucursales para cambiar, como «Cambiar empresa» del sistema contable.
 */
export function SelectorSucursal() {
  const { usuario } = useSesion();
  const actualId = usuario.sucursal?.id ?? '';
  const nombre = usuario.sucursal?.nombre ?? 'Sin sucursal';
  const puedeCambiar = usuario.usuario.esPropietario || usuario.sucursalesDisponibles.some((s) => s.id !== actualId);

  if (!puedeCambiar) {
    return (
      <p className="flex min-h-[28px] min-w-0 max-w-full items-center gap-2 text-sm font-semibold sm:min-h-[var(--control-h)]">
        <Icono nombre="tienda" tamano={16} className="shrink-0 text-[var(--sec)]" />
        <span className="sr-only">Sucursal: </span>
        <span className="min-w-0 truncate">{nombre}</span>
      </p>
    );
  }

  return (
    <Link
      href="/sucursales"
      aria-label={`Sucursal actual: ${nombre}. Cambiar de sucursal`}
      title="Cambiar de sucursal"
      className="flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-sm px-2 text-[0.8125rem] font-semibold transition-colors hover:bg-[var(--ele)] [@media(pointer:coarse)]:h-11"
    >
      <Icono nombre="tienda" tamano={16} className="shrink-0 text-[var(--sec)]" />
      <span className="min-w-0 max-w-[12rem] truncate">{nombre}</span>
      <Icono nombre="chevron-abajo" tamano={14} className="shrink-0 text-[var(--sec)]" />
    </Link>
  );
}
