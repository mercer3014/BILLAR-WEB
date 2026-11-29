import { api } from '@/services/api';

export type TipoDispositivoApi = 'CAJA' | 'TABLET' | 'TELEFONO' | 'PANTALLA' | 'OTRO';

export interface RegistrarDispositivoEntrada {
  nombre: string;
  tipo: TipoDispositivoApi;
}

export interface DispositivoRegistrado {
  id: string;
  nombre: string;
  tipo: TipoDispositivoApi;
}

export interface DispositivoListado extends DispositivoRegistrado {
  estado: 'ACTIVO' | 'REVOCADO';
  ultimoUsoEn: string | null;
  creadoEn: string;
  registradoPor: string | null;
}

export function listarDispositivos(): Promise<DispositivoListado[]> {
  return api<DispositivoListado[]>('/dispositivos');
}

export function registrarDispositivo(datos: RegistrarDispositivoEntrada): Promise<DispositivoRegistrado> {
  return api<DispositivoRegistrado>('/dispositivos', { method: 'POST', body: datos });
}

export function revocarDispositivo(id: string): Promise<void> {
  return api<void>(`/dispositivos/${id}`, { method: 'DELETE' });
}