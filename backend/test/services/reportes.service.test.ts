import { describe, expect, it } from 'vitest';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { PagoReporteFila } from '../../src/models/reportes.model.js';
import { agruparVentas } from '../../src/services/caja.service.js';
import { verificarTotalesVentas } from '../../src/services/reportes.service.js';
import { generarCsv } from '@taco/shared';

const dec = (v: number | string) => new Prisma.Decimal(v);

const pagos: PagoReporteFila[] = [
  {
    id: 'p1',
    cuenta_id: 'c1',
    monto: dec('80.00'),
    estado: 'CONFIRMADO',
    metodo_pago: { codigo: 'EFECTIVO', nombre: 'Efectivo', afecta_efectivo: true, orden: 0 },
  },
  {
    id: 'p2',
    cuenta_id: 'c1',
    monto: dec('20.00'),
    estado: 'CONFIRMADO',
    metodo_pago: { codigo: 'QR', nombre: 'QR', afecta_efectivo: false, orden: 1 },
  },
  {
    id: 'p3',
    cuenta_id: 'c2',
    monto: dec('15.50'),
    estado: 'PENDIENTE',
    metodo_pago: { codigo: 'QR', nombre: 'QR', afecta_efectivo: false, orden: 1 },
  },
];

describe('ReportesService', () => {
  it('los totales del reporte coinciden con la suma de pagos de la jornada', () => {
    const ventas = agruparVentas(
      pagos.map((p) => ({
        id: p.id,
        cuenta_id: p.cuenta_id,
        monto: p.monto,
        estado: p.estado,
        referencia: null,
        fecha: new Date(),
        metodo_pago: p.metodo_pago,
        cuenta: { numero: 1, mesa: null },
      })),
    );
    expect(verificarTotalesVentas(pagos, ventas)).toBe(true);
    expect(ventas.reduce((s, v) => s + v.confirmado.total + v.pendiente.total, 0)).toBe(115.5);
  });

  it('el CSV exportado lleva BOM y acentos', () => {
    const csv = generarCsv([['Encabezado', 'Descripción'], ['Total', '100,00']]);
    expect(csv.codePointAt(0)).toBe(0xfeff);
    expect(csv).toContain('Descripción');
  });
});