/**
 * Reglas compartidas para exportación a Excel (.xlsx).
 */

import { escaparCelda } from './reportes.rule.js';

export const MAX_FILAS_BITACORA_EXPORTAR = 50_000;
export const LOTE_PRODUCTOS_EXPORTAR = 120;

const ES_NUMERO = /^-?\d+([.,]\d+)?$/;

/** Evita que Excel interprete el texto como fórmula (misma idea que CSV). */
export function neutralizarTextoExcel(valor: string): string {
  return escaparCelda(valor).replace(/^"/, '').replace(/"$/, '');
}

export function esTextoPotencialFormula(valor: string): boolean {
  return /^[=+\-@\t\r]/.test(valor) && !ES_NUMERO.test(valor);
}

export function margenProducto(precio: number, costo: number): { bs: number; pct: number | null } {
  const bs = precio - costo;
  if (precio <= 0) return { bs, pct: null };
  return { bs, pct: (bs / precio) * 100 };
}

export function etiquetaTipoProducto(tipo: string): string {
  switch (tipo) {
    case 'SIMPLE':
      return 'Simple';
    case 'COMBO':
      return 'Combo';
    case 'PREPARADO':
      return 'Preparado';
    case 'SERVICIO':
      return 'Servicio';
    default:
      return tipo;
  }
}

export function estadoStockProducto(controla: boolean, stock: number, minimo: number): string {
  if (!controla) return '—';
  return stock <= minimo ? 'Bajo' : 'OK';
}

/** Slug para nombre de archivo: sin acentos, espacios ni caracteres raros. */
export function slugArchivo(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'sucursal';
}

/** `productos-centro-2026-11-29.xlsx` */
export function nombreArchivoXlsx(prefijo: string, sucursalNombre: string, diaLocal: string): string {
  return `${prefijo}-${slugArchivo(sucursalNombre)}-${diaLocal}.xlsx`;
}

/** Día calendario AAAA-MM-DD en la zona indicada (p. ej. America/La_Paz). */
export function diaCalendarioEnZona(fecha: Date, zonaHoraria: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zonaHoraria, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    fecha,
  );
}

export function textoFechaHoraZona(fecha: Date, zonaHoraria: string): string {
  return new Intl.DateTimeFormat('es-BO', {
    timeZone: zonaHoraria,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(fecha);
}

export function componentesATexto(
  filas: readonly { cantidad: number; codigo: string; nombre: string }[],
): string {
  if (!filas.length) return '';
  return filas.map((c) => `${c.cantidad}× ${c.codigo} ${c.nombre}`).join('; ');
}

export function presentacionesATexto(
  filas: readonly { nombre: string; factor: number; codigoBarras: string | null }[],
): string {
  if (!filas.length) return '';
  return filas
    .map((p) => `${p.nombre} (×${p.factor}${p.codigoBarras ? ` · ${p.codigoBarras}` : ''})`)
    .join('; ');
}

/** Detalle legible de una entrada de bitácora (descripción + JSON resumido si aplica). */
export function detalleBitacoraLegible(descripcion: string | null, datosAntes: unknown, datosDespues: unknown): string {
  const partes: string[] = [];
  if (descripcion?.trim()) partes.push(descripcion.trim());
  const json = compactarJsonBitacora(datosAntes, datosDespues);
  if (json) partes.push(json);
  return partes.join(' · ').slice(0, 800);
}

function compactarJsonBitacora(antes: unknown, despues: unknown): string {
  if (!antes && !despues) return '';
  try {
    const trozos: string[] = [];
    if (antes) trozos.push(`antes: ${JSON.stringify(antes)}`);
    if (despues) trozos.push(`después: ${JSON.stringify(despues)}`);
    return trozos.join(' | ').slice(0, 500);
  } catch {
    return '';
  }
}