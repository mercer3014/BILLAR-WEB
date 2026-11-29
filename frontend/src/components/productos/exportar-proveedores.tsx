'use client';

import { descargarProveedoresExcel } from '@/services/exportar.service';
import { BotonExportarExcel } from './boton-exportar-excel';

export function ExportarProveedores({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <BotonExportarExcel onExportar={() => descargarProveedoresExcel()} />;
}