import { ETIQUETA_CLASE_MERMA, type ClaseMerma } from '@taco/shared';
import type { NombreIcono } from '@/components/ui/icono';

export const ICONO_CLASE_MERMA: Record<ClaseMerma, NombreIcono> = {
  ROTURA: 'merma-rotura',
  CORTESIA: 'merma-cortesia',
  CONSUMO_PERSONAL: 'merma-personal',
  VENCIDO: 'merma-vencido',
  OTRA: 'merma-otra',
};

/** Etiqueta corta para los botones compactos; el `aria-label` lleva el texto completo. */
export const ETIQUETA_CORTA_MERMA: Record<ClaseMerma, string> = {
  ROTURA: 'Rotura',
  CORTESIA: 'Cortesía',
  CONSUMO_PERSONAL: 'Personal',
  VENCIDO: 'Vencido',
  OTRA: 'Otra',
};

export function etiquetaClaseMerma(clase: ClaseMerma): string {
  return ETIQUETA_CLASE_MERMA[clase];
}
