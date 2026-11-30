import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

const nombrePersona = { select: { persona: { select: { nombres: true, apellidos: true } } } } satisfies Prisma.UsuarioDefaultArgs;

const seleccionVenta = {
  id: true,
  numero: true,
  estado: true,
  abierta_en: true,
  total: true,
  cliente: { select: { nombre: true } },
  cuenta_origen: { select: { numero: true } },
  abierta_por: nombrePersona,
  items: {
    where: { estado: 'ACTIVO' },
    select: { descripcion: true, cantidad: true },
    orderBy: { agregado_en: 'asc' },
    take: 20,
  },
  pagos: {
    where: { estado: { in: ['CONFIRMADO', 'PENDIENTE'] } },
    select: {
      metodo_pago: { select: { nombre: true } },
      registrado_por: nombrePersona,
    },
    orderBy: { fecha: 'asc' },
  },
} satisfies Prisma.CuentaSelect;

export type VentaListadoFila = Prisma.CuentaGetPayload<{ select: typeof seleccionVenta }>;

export interface FiltroVentasMostrador {
  sucursalId: string;
  desde: Date;
  hasta: Date;
  estado?: 'ABIERTA' | 'COBRADA' | 'CREDITO' | 'ANULADA';
  pagina: number;
  porPagina: number;
}

/** CAPA MODEL: consultas de ventas de mostrador. */
@Injectable()
export class VentasModel {
  constructor(private readonly db: PrismaService) {}

  jornadaAbierta(sucursalId: string): Promise<{ id: string; fecha_operativa: Date } | null> {
    return this.db.jornada.findFirst({
      where: { sucursal_id: sucursalId, estado: { in: ['ABIERTA', 'REABIERTA'] } },
      select: { id: true, fecha_operativa: true },
      orderBy: { abierta_en: 'desc' },
    });
  }

  async listar(f: FiltroVentasMostrador): Promise<{ filas: VentaListadoFila[]; total: number }> {
    const where: Prisma.CuentaWhereInput = {
      sucursal_id: f.sucursalId,
      origen: 'MOSTRADOR',
      abierta_en: { gte: f.desde, lt: f.hasta },
      ...(f.estado ? { estado: f.estado } : {}),
    };
    const [filas, total] = await Promise.all([
      this.db.cuenta.findMany({
        where,
        select: seleccionVenta,
        orderBy: { numero: 'desc' },
        skip: (f.pagina - 1) * f.porPagina,
        take: f.porPagina,
      }),
      this.db.cuenta.count({ where }),
    ]);
    return { filas, total };
  }
}