import type {
  EntradaBitacora,
  FiltrosBitacora,
  FiltrosBitacoraOpciones,
  OpcionesBitacora,
  RespuestaPaginada,
} from '@taco/shared';
import { api } from '@/services/api';

function consultaDesdeFiltros(filtros: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '') params.set(clave, String(valor));
  }
  const cadena = params.toString();
  return cadena ? `?${cadena}` : '';
}

export function listarBitacora(filtros: FiltrosBitacora): Promise<RespuestaPaginada<EntradaBitacora>> {
  return api<RespuestaPaginada<EntradaBitacora>>(`/bitacora${consultaDesdeFiltros(filtros)}`);
}

export function opcionesBitacora(filtros: FiltrosBitacoraOpciones = {}): Promise<OpcionesBitacora> {
  return api<OpcionesBitacora>(`/bitacora/opciones${consultaDesdeFiltros(filtros)}`);
}