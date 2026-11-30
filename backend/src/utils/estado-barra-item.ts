import type { EstadoBarra } from '../generated/prisma/client.js';

export function estadoBarraAlCrear(vaABarra: boolean): { estado_barra: EstadoBarra | null } {
  return { estado_barra: vaABarra ? 'PENDIENTE' : null };
}

export function estadoBarraAlDividir(item: {
  estado_barra: EstadoBarra | null;
  listo_en: Date | null;
  entregado_en: Date | null;
  listo_por_id: string | null;
}): {
  estado_barra: EstadoBarra | null;
  listo_en: Date | null;
  entregado_en: Date | null;
  listo_por_id: string | null;
} {
  return {
    estado_barra: item.estado_barra,
    listo_en: item.listo_en,
    entregado_en: item.entregado_en,
    listo_por_id: item.listo_por_id,
  };
}