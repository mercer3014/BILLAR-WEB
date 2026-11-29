import type { NombreIcono } from '@/components/ui/icono';

export type ModuloPendiente = {
  titulo: string;
  icono: NombreIcono;
  funciones: readonly string[];
};

/** Módulos del menú que aún no se construyen: qué incluirá cada uno. */
export const modulosPendientes = {
} satisfies Record<string, ModuloPendiente>;
