'use client';

import { tienePermiso } from '@taco/shared';
import { SeccionBitacora } from '@/components/ajustes/seccion-bitacora';
import { useSesion } from '@/components/providers/contexto-sesion';

export function PantallaBitacora() {
  const { usuario } = useSesion();
  const puede = usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'bitacora.ver');

  if (!puede) {
    return (
      <div className="flex min-w-0 flex-1 flex-col px-3 py-12 text-center sm:px-4">
        <p className="text-[var(--sec)]">No tienes permiso para ver la bitácora en esta sucursal.</p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">
      <SeccionBitacora />
    </div>
  );
}
