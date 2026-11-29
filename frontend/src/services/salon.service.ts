import type { ResumenSalon } from '@taco/shared';
import { api } from '@/services/api';

export function obtenerSalon(): Promise<ResumenSalon> {
  return api<ResumenSalon>('/salon');
}