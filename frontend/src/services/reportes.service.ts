import type { ExportarReportes, FiltroReportes, ReporteResumen } from '@taco/shared';
import { api, baseUrl } from '@/services/api';

function queryDeFiltro(filtro: FiltroReportes): string {
  const q = new URLSearchParams({ desde: filtro.desde, hasta: filtro.hasta });
  if (filtro.sucursalId) q.set('sucursalId', filtro.sucursalId);
  return q.toString();
}

export function obtenerResumenReportes(filtro: FiltroReportes): Promise<ReporteResumen> {
  return api<ReporteResumen>(`/reportes/resumen?${queryDeFiltro(filtro)}`);
}

export async function descargarCsvReportes(opciones: ExportarReportes): Promise<void> {
  const q = new URLSearchParams({
    desde: opciones.desde,
    hasta: opciones.hasta,
    seccion: opciones.seccion,
  });
  if (opciones.sucursalId) q.set('sucursalId', opciones.sucursalId);
  const respuesta = await fetch(`${baseUrl}/reportes/exportar?${q}`, { credentials: 'include' });
  if (!respuesta.ok) throw new Error('No se pudo exportar el reporte.');
  const texto = await respuesta.text();
  const blob = new Blob([texto], { type: 'text/csv;charset=utf-8' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = `reportes-${opciones.desde}-${opciones.hasta}.csv`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}