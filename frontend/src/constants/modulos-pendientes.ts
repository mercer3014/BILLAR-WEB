import type { NombreIcono } from '@/components/ui/icono';

export type ModuloPendiente = {
  titulo: string;
  icono: NombreIcono;
  funciones: readonly string[];
};

/** Módulos del menú que aún no se construyen: qué incluirá cada uno. */
export const modulosPendientes = {
  productos: {
    titulo: 'Productos',
    icono: 'productos',
    funciones: ['Catálogo por categoría', 'Precios', 'Stock con kardex', 'Alertas de stock mínimo'],
  },
} satisfies Record<string, ModuloPendiente>;
