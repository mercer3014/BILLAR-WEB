import ExcelJS from 'exceljs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { LibroExportacion } from '../../src/services/exportar-libro.service.js';
import { detalleBitacoraLegible, neutralizarTextoExcel } from '@taco/shared';

describe('ExportarService / libro Excel', () => {
  it('neutraliza fórmulas en celdas de texto', () => {
    expect(neutralizarTextoExcel('=CMD|calc')).toBe("'=CMD|calc");
  });

  it('arma detalle legible de bitácora con descripción y JSON', () => {
    const texto = detalleBitacoraLegible('Ajuste de stock', { stock: 5 }, null);
    expect(texto).toContain('Ajuste de stock');
    expect(texto).toContain('stock');
  });

  it('genera un libro de productos con imagen incrustada y columnas de catálogo', async () => {
    const png = await sharp({
      create: { width: 80, height: 80, channels: 3, background: { r: 40, g: 120, b: 200 } },
    })
      .png()
      .toBuffer();

    const meta = {
      negocio: 'Demo',
      sucursal: 'Centro',
      generadoTexto: '01/01/2026 10:00:00',
      tituloHoja: 'Productos',
      lineasFiltro: [] as string[],
    };
    const cols = ['Foto', 'Código', 'Nombre', 'Precio venta (Bs)'];
    const libro = new LibroExportacion(meta, cols, [8, 12, 20, 14]);
    const fila = libro.filaSiguiente();
    libro.agregarImagen(fila, 1, png);
    libro.celdaTexto(fila, 2, '=MALO');
    libro.celdaTexto(fila, 3, 'Cerveza');
    libro.celdaNumero(fila, 4, 15);
    const media = (libro.workbook() as ExcelJS.Workbook & { model?: { media?: unknown[] } }).model?.media ?? [];
    expect(media.length).toBeGreaterThan(0);
    const { buffer } = await libro.finalizar();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const hoja = wb.worksheets[0]!;
    const codigo = hoja.getRow(fila).getCell(2).value;
    expect(String(codigo)).toMatch(/^'/);
    expect(hoja.getRow(fila).getCell(3).value).toBe('Cerveza');
  });
});