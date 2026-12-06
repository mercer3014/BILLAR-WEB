import 'reflect-metadata';
import { ROLES_INICIALES } from '@taco/shared';
import { describe, expect, it, vi } from 'vitest';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import { Prisma } from '../../src/generated/prisma/client.js';
import type { CajaModel, OperacionesCaja } from '../../src/models/caja.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { CajaService, TURNOS_POR_PAGINA } from '../../src/services/caja.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const dec = (v: number | string) => new Prisma.Decimal(v);
const persona = (nombres: string) => ({ persona: { nombres, apellidos: null } });

const ctx: ContextoSolicitud = {
  usuarioId: 'u-encargado',
  organizacionId: 'org',
  sucursalId: 'suc',
  sesionId: 'ses',
  dispositivoId: null,
  permisos: { ...ROLES_INICIALES.Encargado } as Record<string, string>,
  ip: null,
  agenteUsuario: null,
};

function turnoCerrado(n: number, diferencia: number | null) {
  return {
    id: `turno-${n}`,
    numero: n,
    estado: diferencia !== null && diferencia !== 0 ? 'CERRADO_CON_DIFERENCIA' : 'CERRADO',
    abierto_en: new Date('2026-11-28T14:00:00Z'),
    cerrado_en: new Date('2026-11-28T22:00:00Z'),
    fondo_inicial: dec(200),
    caja: { nombre: 'Caja principal' },
    jornada: { fecha_operativa: new Date('2026-11-28T00:00:00Z') },
    cajero: persona('Mariela'),
    cerrado_por: persona('Jorge'),
    arqueos:
      diferencia === null
        ? []
        : [
            {
              efectivo_esperado: dec(500),
              efectivo_contado: dec(500 + diferencia),
              diferencia: dec(diferencia),
              dentro_tolerancia: Math.abs(diferencia) <= 1,
            },
          ],
  };
}

function entorno(filas: ReturnType<typeof turnoCerrado>[], op: Partial<Record<keyof OperacionesCaja, unknown>> = {}) {
  const turnosCerrados = vi.fn(async (_s: string, limite: number, despuesDe?: string) => {
    const desde = despuesDe ? filas.findIndex((f) => f.id === despuesDe) + 1 : 0;
    return filas.slice(desde, desde + limite);
  });
  const modelo = {
    turnosCerrados,
    transaccion: (_s: string, fn: (o: OperacionesCaja) => Promise<unknown>) => fn(op as unknown as OperacionesCaja),
  } as unknown as CajaModel;
  const caja = new CajaService(
    modelo,
    { registrar: vi.fn() } as unknown as BitacoraService,
    { emitir: vi.fn() } as unknown as EventosGateway,
  );
  return { caja, turnosCerrados };
}

describe('Historial de cajas', () => {
  it('devuelve esperado, contado y diferencia del último conteo, y pagina', async () => {
    const filas = Array.from({ length: TURNOS_POR_PAGINA + 3 }, (_, i) => turnoCerrado(100 - i, i === 0 ? -5 : 0));
    const { caja, turnosCerrados } = entorno(filas);

    const primera = await caja.historial(ctx);
    expect(primera.turnos).toHaveLength(TURNOS_POR_PAGINA);
    expect(primera.turnos[0]).toMatchObject({
      numero: 100,
      cajero: 'Mariela',
      cerradoPor: 'Jorge',
      esperado: 500,
      contado: 495,
      diferencia: -5,
      estadoDiferencia: 'FALTANTE',
      estado: 'CERRADO_CON_DIFERENCIA',
      fechaOperativa: '2026-11-28',
    });
    expect(primera.siguiente).toBe(filas[TURNOS_POR_PAGINA - 1]!.id);
    expect(turnosCerrados).toHaveBeenCalledWith('suc', TURNOS_POR_PAGINA + 1, undefined);

    const segunda = await caja.historial(ctx, primera.siguiente!);
    expect(segunda.turnos).toHaveLength(3);
    expect(segunda.siguiente).toBeNull();
  });

  it('un turno sin conteo de cierre no inventa montos', async () => {
    const { caja } = entorno([turnoCerrado(7, null)]);
    const { turnos } = await caja.historial(ctx);
    expect(turnos[0]).toMatchObject({ esperado: null, contado: null, diferencia: null, estadoDiferencia: null });
  });

  it('el reporte de un turno abierto da 409; uno cerrado vuelve a armar el Z con su conteo', async () => {
    const turnoBase = {
      id: 'turno-1',
      numero: 1,
      caja_id: 'gaveta',
      cajero_id: 'u-cajera',
      cerrado_por_id: 'u-encargado',
      fondo_inicial: dec(200),
      fondo_siguiente: dec(200),
      abierto_en: new Date('2026-11-28T14:00:00Z'),
      cerrado_en: new Date('2026-11-28T22:00:00Z'),
      caja: { nombre: 'Caja principal', fondo_estandar: dec(200) },
      jornada: { fecha_operativa: new Date('2026-11-28T00:00:00Z') },
      cajero: persona('Mariela'),
      sucursal: { nombre: 'Centro', configuracion_ticket: null },
    };
    const op = (estado: string) => ({
      leerTurno: async () => ({ ...turnoBase, estado }),
      pagosDelTurno: async () => [
        {
          id: 'p1',
          cuenta_id: 'c1',
          monto: dec(38),
          estado: 'CONFIRMADO',
          referencia: null,
          fecha: new Date('2026-11-28T15:00:00Z'),
          metodo_pago: { codigo: 'EFECTIVO', nombre: 'Efectivo', afecta_efectivo: true, orden: 0 },
          cuenta: { numero: 1, mesa: { nombre: 'Pool 1' } },
        },
      ],
      movimientosDelTurno: async () => [],
      cuentasAbiertasDelTurno: async () => [],
      costoMermasDelTurno: async () => dec(0),
      arqueoDeCierre: async () => ({
        id: 'a1',
        version: 1,
        efectivo_contado: dec(238),
        diferencia: dec(0),
        dentro_tolerancia: true,
        comentario: null,
        hash_reporte: 'h'.repeat(64),
        aprobado_por: null,
      }),
      conteoDeArqueo: async () => [{ cantidad: 2, subtotal: dec(200), denominacion: { etiqueta: 'Bs 100', valor: dec(100) } }],
      parametro: async () => null,
      nombreUsuario: async (id: string) => (id === 'u-encargado' ? 'Jorge' : '?'),
    });

    await expect(entorno([], op('ABIERTO')).caja.reporteDeTurno(ctx, 'turno-1')).rejects.toMatchObject({
      estadoHttp: 409,
    });

    const reporte = await entorno([], op('CERRADO')).caja.reporteDeTurno(ctx, 'turno-1');
    expect(reporte.tipo).toBe('Z');
    expect(reporte.efectivo.esperado).toBe(238);
    expect(reporte.cierre).toMatchObject({
      contado: 238,
      diferencia: 0,
      estado: 'CUADRA',
      fondoSiguiente: 200,
      aRetirar: 38,
      cerradoPor: 'Jorge',
      huella: 'h'.repeat(64),
    });
  });
});
