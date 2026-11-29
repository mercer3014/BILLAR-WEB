import ExcelJS from 'exceljs';
import { neutralizarTextoExcel } from '@taco/shared';

const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FORMATO_BS = '#,##0.00';
const FORMATO_FECHA = 'dd/mm/yyyy';
const ZONA_EXCEL = 'America/La_Paz';

const formateadores = new Map<string, Intl.DateTimeFormat>();

/** Date cuyos campos UTC son la hora local de la zona (lo que Excel debe mostrar). */
export function horaDePared(fecha: Date, zona: string): Date {
  let f = formateadores.get(zona);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zona,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formateadores.set(zona, f);
  }
  const p = Object.fromEntries(f.formatToParts(fecha).map((x) => [x.type, x.value]));
  return new Date(Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!));
}
const FORMATO_FECHA_HORA = 'dd/mm/yyyy hh:mm';

export interface MetaExportacion {
  negocio: string;
  sucursal: string;
  generadoTexto: string;
  tituloHoja: string;
  lineasFiltro: string[];
}

export interface ResultadoLibro {
  buffer: Buffer;
  tipo: typeof TIPO_XLSX;
}

export class LibroExportacion {
  private readonly wb = new ExcelJS.Workbook();
  private readonly hoja: ExcelJS.Worksheet;
  private filaTabla = 1;

  constructor(meta: MetaExportacion, encabezados: readonly string[], anchos?: readonly number[]) {
    this.hoja = this.wb.addWorksheet(meta.tituloHoja.slice(0, 31));
    this.escribirTitulo(meta, encabezados.length);
    this.filaTabla = meta.lineasFiltro.length > 0 ? 5 + meta.lineasFiltro.length : 5;
    const filaEnc = this.hoja.getRow(this.filaTabla);
    encabezados.forEach((texto, i) => {
      const celda = filaEnc.getCell(i + 1);
      celda.value = texto;
      celda.font = { bold: true };
    });
  if (anchos) {
      encabezados.forEach((_, i) => {
        this.hoja.getColumn(i + 1).width = anchos[i] ?? 14;
      });
    }
    this.hoja.views = [{ state: 'frozen', ySplit: this.filaTabla, activeCell: `A${this.filaTabla + 1}` }];
    this.hoja.autoFilter = {
      from: { row: this.filaTabla, column: 1 },
      to: { row: this.filaTabla, column: encabezados.length },
    };
  }

  filaSiguiente(): number {
    return ++this.filaTabla;
  }

  numeroFilaTabla(): number {
    return this.filaTabla;
  }

  celdaTexto(fila: number, col: number, valor: string | null | undefined): void {
    const texto = valor ?? '';
    const seguro = typeof texto === 'string' ? neutralizarTextoExcel(texto) : '';
    this.hoja.getRow(fila).getCell(col).value = seguro;
  }

  celdaNumero(fila: number, col: number, valor: number | null | undefined, formato = FORMATO_BS): void {
    const celda = this.hoja.getRow(fila).getCell(col);
    celda.value = valor ?? null;
    if (valor != null && !Number.isNaN(valor)) celda.numFmt = formato;
  }

  celdaFecha(fila: number, col: number, valor: Date | null | undefined, conHora = false): void {
    if (!valor) return;
    const celda = this.hoja.getRow(fila).getCell(col);
    // Excel no tiene zona horaria: se escribe la hora de pared de La Paz (si no, después
    // de las 20:00 la fecha saldría como el día siguiente, en UTC)
    celda.value = horaDePared(valor, ZONA_EXCEL);
    celda.numFmt = conHora ? FORMATO_FECHA_HORA : FORMATO_FECHA;
  }

  agregarImagen(fila: number, col: number, png: Buffer, altoFila = 52): void {
    const id = this.wb.addImage({ buffer: png as unknown as ExcelJS.Buffer, extension: 'png' });
    this.hoja.addImage(id, {
      tl: { col: col - 1 + 0.15, row: fila - 1 + 0.1 },
      ext: { width: 48, height: 48 },
    });
    this.hoja.getRow(fila).height = altoFila;
    this.hoja.getColumn(col).width = Math.max(this.hoja.getColumn(col).width ?? 10, 9);
  }

  async finalizar(): Promise<ResultadoLibro> {
    const buffer = Buffer.from(await this.wb.xlsx.writeBuffer());
    return { buffer, tipo: TIPO_XLSX };
  }

  workbook(): ExcelJS.Workbook {
    return this.wb;
  }

  private escribirTitulo(meta: MetaExportacion, columnas: number): void {
    const unir = Math.max(columnas, 4);
    const poner = (fila: number, texto: string, negrita = false) => {
      const r = this.hoja.getRow(fila);
      r.getCell(1).value = texto;
      if (negrita) r.getCell(1).font = { bold: true, size: 12 };
      if (unir > 1) this.hoja.mergeCells(fila, 1, fila, unir);
    };
    poner(1, meta.negocio, true);
    poner(2, `Sucursal: ${meta.sucursal}`);
    poner(3, `Generado: ${meta.generadoTexto}`);
    let f = 4;
    for (const linea of meta.lineasFiltro) {
      poner(f, linea);
      f += 1;
    }
  }
}

export { TIPO_XLSX };