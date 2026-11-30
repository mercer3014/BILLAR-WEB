import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { BarraModel, ItemBarraFila } from '../../src/models/barra.model.js';
import { BarraService } from '../../src/services/barra.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const SUC = '01950000-0000-7000-8000-000000000010';
const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000100',
  organizacionId: '01950000-0000-7000-8000-000000000001',
  sucursalId: SUC,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'barra.ver': 'true' },
  ip: null,
  agenteUsuario: null,
};

const fila = (estado: 'PENDIENTE' | 'LISTO' | 'ENTREGADO', id = 'item-1'): ItemBarraFila =>
  ({
    id,
    cuenta_id: 'cuenta-1',
    producto_id: 'prod-1',
    descripcion: 'Paceña',
    cantidad: new Prisma.Decimal(2),
    estado_barra: estado,
    agregado_en: new Date('2026-11-29T20:00:00Z'),
    listo_en: estado !== 'PENDIENTE' ? new Date('2026-11-29T20:01:00Z') : null,
    entregado_en: estado === 'ENTREGADO' ? new Date('2026-11-29T20:02:00Z') : null,
    producto: { imagen: { ruta: '/demo/x.webp' } },
    agregado_por: { persona: { nombres: 'Ana', apellidos: 'López' } },
    cuenta: { id: 'cuenta-1', numero: 7, origen: 'MESA', observacion: null, mesa: { nombre: 'Pool 3' } },
  }) as ItemBarraFila;

describe('BarraService', () => {
  it('listar agrupa por cuenta', async () => {
    const modelo = {
      listarActivos: vi.fn().mockResolvedValue([fila('PENDIENTE'), { ...fila('PENDIENTE', 'item-2') }]),
      transaccion: vi.fn(),
    } as unknown as BarraModel;
    const svc = new BarraService(modelo, { registrar: vi.fn() } as never, { emitir: vi.fn() } as never);
    const r = await svc.listar(CTX);
    expect(r.pedidos).toHaveLength(1);
    expect(r.pedidos[0]?.destino).toBe('Pool 3');
    expect(r.pedidos[0]?.items).toHaveLength(2);
  });

  it('entregado exige LISTO', async () => {
    let item = fila('PENDIENTE');
    const modelo = {
      listarActivos: vi.fn(),
      transaccion: async (_s: string, fn: (op: unknown) => Promise<void>) => {
        await fn({
          bloquearItem: async () => item,
          actualizarEstado: async () => true,
        });
      },
    } as unknown as BarraModel;
    const svc = new BarraService(modelo, { registrar: vi.fn() } as never, { emitir: vi.fn() } as never);
    await expect(svc.marcarEntregado(CTX, 'item-1')).rejects.toMatchObject({ estadoHttp: HttpStatus.BAD_REQUEST });
    item = fila('LISTO');
    await expect(svc.marcarEntregado(CTX, 'item-1')).resolves.toBeUndefined();
  });
});