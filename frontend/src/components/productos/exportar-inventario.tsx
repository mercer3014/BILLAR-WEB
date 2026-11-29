'use client';

import type { ExportarProductos } from '@taco/shared';
import { descargarProductosExcel } from '@/services/exportar.service';
import { BotonExportarExcel } from './boton-exportar-excel';

export function ExportarInventario({ visible, filtro }: { visible: boolean; filtro: ExportarProductos }) {
  if (!visible) return null;
  return <BotonExportarExcel onExportar={() => descargarProductosExcel(filtro)} etiqueta="Exportar inventario a Excel" />;
}