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

export function registrarDispositivo(datos: RegistrarDispositivoEntrada): Promise<DispositivoRegistrado> {
  return api<DispositivoRegistrado>('/dispositivos', { method: 'POST', body: datos });
}