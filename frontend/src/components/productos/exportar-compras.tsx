'use client';

import { descargarComprasExcel } from '@/services/exportar.service';
import { BotonExportarExcel } from './boton-exportar-excel';

export function ExportarCompras({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <BotonExportarExcel onExportar={() => descargarComprasExcel()} />;
}