import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { EVENTOS_CAJA, EVENTOS_INVENTARIO, registrarMermaSchema } from '@taco/shared';
import { describe, expect, it, vi } from 'vitest';
import type { EventosGateway } from '../../src/gateways/eventos.gateway.js';
import { Prisma } from '../../src/generated/prisma/client.js';
import type {
  CatalogoMermaFila,
  MermaListadoFila,
  MermasModel,
  OperacionesMerma,
  ProductoMermaFila,
} from '../../src/models/mermas.model.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import { MermasService } from '../../src/services/mermas.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const SUC = '01950000-0000-7000-8000-000000000010';
const TURNO = '01950000-0000-7000-8000-000000000099';
const PROD_CERVEZA = '01950000-0000-7000-8000-000000000040';
const PROD_PAPAS = '01950000-0000-7000-8000-000000000041';
const PROD_COMBO = '01950000-0000-7000-8000-000000000042';

const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000100',
  organizacionId: '01950000-0000-7000-8000-000000000001',
  sucursalId: SUC,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'inventario.merma': 'true' },
  ip: null,
  agenteUsuario: null,
};

const dec = (v: number | string) => new Prisma.Decimal(v);

interface ProductoMemoria {
  id: string;
  nombre: string;
  tipo: 'SIMPLE' | 'COMBO' | 'PREPARADO' | 'SERVICIO';
  estado: 'ACTIVO' | 'INACTIVO';
  controla_stock: boolean;
  stock_actual: Prisma.Decimal;
  costo_promedio: Prisma.Decimal;
  componentes: { cantidad: Prisma.Decimal; componenteId: string }[];
}

function crearEntorno(productosIniciales: ProductoMemoria[], turnoAbiertoId: string | null = TURNO) {
  const productos = new Map(productosIniciales.map((p) => [p.id, { ...p }]));
  const movimientos: {
    id: string;
    producto_id: string;
    tipo: string;
    clase_ajuste: string | null;
    turno_id: string | null;
    cantidad: Prisma.Decimal;
    costo_unitario: Prisma.Decimal;
    saldo_resultante: Prisma.Decimal;
    referencia_tipo: string | null;
    referencia_id: string | null;
    motivo: string | null;
    usuario_id: string;
    fecha: Date;
  }[] = [];

  const aReceta = (p: ProductoMemoria): ProductoMermaFila => ({
    id: p.id,
    nombre: p.nombre,
    tipo: p.tipo,
    estado: p.estado,
    controla_stock: p.controla_stock,
    stock_actual: p.stock_actual,
    costo_promedio: p.costo_promedio,
    componentes: p.componentes.map((c) => {
      const hijo = productos.get(c.componenteId)!;
      return {
        cantidad: c.cantidad,
        componente: {
          id: hijo.id,
          nombre: hijo.nombre,
          tipo: hijo.tipo,
          estado: hijo.estado,
          controla_stock: hijo.controla_stock,
          stock_actual: hijo.stock_actual,
          costo_promedio: hijo.costo_promedio,
        },
      };
    }),
  });

  const op: OperacionesMerma = {
    buscarProductoConReceta: async (id) => {
      const p = productos.get(id);
      return p ? aReceta(p) : null;
    },
    bloquearProductos: async () => undefined,
    leerProductoBloqueado: async (id) => {
      const p = productos.get(id);
      if (!p) return null;
      return {
        id: p.id,
        nombre: p.nombre,
        tipo: p.tipo,
        controla_stock: p.controla_stock,
        estado: p.estado,
        stock_actual: p.stock_actual,
        costo_promedio: p.costo_promedio,
      };
    },
    fijarSaldo: async (id, stock, costo) => {
      const p = productos.get(id)!;
      p.stock_actual = stock;
      p.costo_promedio = costo;
    },
    movimiento: async (datos) => {
      const id = `mov-${movimientos.length + 1}`;
      movimientos.push({
        id,
        producto_id: datos.producto_id,
        tipo: datos.tipo,
        clase_ajuste: datos.clase_ajuste ?? null,
        turno_id: datos.turno_id ?? null,
        cantidad: datos.cantidad,
        costo_unitario: datos.costo_unitario,
        saldo_resultante: datos.saldo_resultante,
        referencia_tipo: datos.referencia_tipo ?? null,
        referencia_id: datos.referencia_id ?? null,
        motivo: datos.motivo ?? null,
        usuario_id: datos.usuario_id,
        fecha: datos.fecha,
      });
      return { id };
    },
    turnoAbierto: async () => (turnoAbiertoId ? { id: turnoAbiertoId } : null),
  };

  const modelo = {
    transaccion: async <T>(_s: string, fn: (operacion: OperacionesMerma) => Promise<T>) => fn(op),
    zonaHorariaSucursal: async () => 'America/La_Paz',
    listar: vi.fn(),
    listarProductosParaMerma: vi.fn(),
  } as unknown as MermasModel & { listar: ReturnType<typeof vi.fn>; listarProductosParaMerma: ReturnType<typeof vi.fn> };

  const bitacora = { registrar: vi.fn() } as unknown as BitacoraService & { registrar: ReturnType<typeof vi.fn> };
  const tiempoReal = { emitir: vi.fn() } as unknown as EventosGateway & { emitir: ReturnType<typeof vi.fn> };
  const servicio = new MermasService(modelo, bitacora, tiempoReal);

  return { servicio, modelo, productos, movimientos, bitacora, tiempoReal };
}

describe('MermasService', () => {
  it('descuenta stock, crea movimiento MERMA con clase y turno, registra bitácora y emite eventos', async () => {
    const { servicio, productos, movimientos, bitacora, tiempoReal } = crearEntorno([
      {
        id: PROD_CERVEZA,
        nombre: 'Paceña 620ml',
        tipo: 'SIMPLE',
        estado: 'ACTIVO',
        controla_stock: true,
        stock_actual: dec(24),
        costo_promedio: dec('11.5000'),
        componentes: [],
      },
    ]);

    const entrada = registrarMermaSchema.parse({
      productoId: PROD_CERVEZA,
      cantidad: 2,
      clase: 'ROTURA',
      nota: 'Se cayó al abrir el enfriador',
    });

    const resultado = await servicio.registrar(CTX, entrada, new Date('2026-11-29T20:00:00Z'));

    expect(resultado).toMatchObject({
      productoId: PROD_CERVEZA,
      cantidad: 2,
      clase: 'ROTURA',
      tipo: 'MERMA',
      costoUnitario: 11.5,
      costoTotal: 23,
      stockRestante: 22,
      turnoId: TURNO,
      componentesDescontados: 1,
    });
    expect(productos.get(PROD_CERVEZA)!.stock_actual.toFixed(3)).toBe('22.000');
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0]).toMatchObject({
      producto_id: PROD_CERVEZA,
      tipo: 'MERMA',
      clase_ajuste: 'ROTURA',
      turno_id: TURNO,
      motivo: 'Se cayó al abrir el enfriador',
    });
    expect(movimientos[0]!.cantidad.toFixed(3)).toBe('-2.000');
    expect(bitacora.registrar).toHaveBeenCalledOnce();
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC, EVENTOS_CAJA.cambio, {});
    expect(tiempoReal.emitir).toHaveBeenCalledWith(SUC, EVENTOS_INVENTARIO.cambio, {});
  });

  it('un combo descuenta el stock de sus componentes y registra CONSUMO_INTERNO para cortesía', async () => {
    const { servicio, productos, movimientos } = crearEntorno([
      {
        id: PROD_CERVEZA,
        nombre: 'Paceña',
        tipo: 'SIMPLE',
        estado: 'ACTIVO',
        controla_stock: true,
        stock_actual: dec(20),
        costo_promedio: dec('10.0000'),
        componentes: [],
      },
      {
        id: PROD_PAPAS,
        nombre: 'Papas fritas',
        tipo: 'SIMPLE',
        estado: 'ACTIVO',
        controla_stock: true,
        stock_actual: dec(10),
        costo_promedio: dec('7.5000'),
        componentes: [],
      },
      {
        id: PROD_COMBO,
        nombre: 'Combo Junte',
        tipo: 'COMBO',
        estado: 'ACTIVO',
        controla_stock: false,
        stock_actual: dec(0),
        costo_promedio: dec(0),
        componentes: [
          { componenteId: PROD_CERVEZA, cantidad: dec(3) },
          { componenteId: PROD_PAPAS, cantidad: dec(1) },
        ],
      },
    ]);

    const resultado = await servicio.registrar(
      CTX,
      { productoId: PROD_COMBO, cantidad: 2, clase: 'CORTESIA', nota: 'Cliente frecuente' },
      new Date('2026-11-29T21:00:00Z'),
    );

    expect(resultado.tipo).toBe('CONSUMO_INTERNO');
    expect(resultado.clase).toBe('CORTESIA');
    expect(resultado.componentesDescontados).toBe(2);
    // 2 combos = 6 cervezas (60 Bs) + 2 papas (15 Bs) = 75 Bs total; 37.50 Bs por combo
    expect(resultado.costoTotal).toBe(75);
    expect(resultado.costoUnitario).toBe(37.5);
    expect(resultado.stockRestante).toBeNull();
    expect(productos.get(PROD_CERVEZA)!.stock_actual.toFixed(3)).toBe('14.000');
    expect(productos.get(PROD_PAPAS)!.stock_actual.toFixed(3)).toBe('8.000');
    expect(movimientos).toHaveLength(2);
    for (const m of movimientos) {
      expect(m.tipo).toBe('CONSUMO_INTERNO');
      expect(m.clase_ajuste).toBe('CORTESIA');
      expect(m.turno_id).toBe(TURNO);
      expect(m.referencia_tipo).toBe('merma_combo');
      expect(m.referencia_id).toBe(PROD_COMBO);
    }
  });

  it('rechaza con 409 SIN_STOCK si un componente no alcanza y no descuenta nada', async () => {
    const { servicio, productos, movimientos } = crearEntorno([
      {
        id: PROD_CERVEZA,
        nombre: 'Paceña',
        tipo: 'SIMPLE',
        estado: 'ACTIVO',
        controla_stock: true,
        stock_actual: dec(2),
        costo_promedio: dec('10.0000'),
        componentes: [],
      },
      {
        id: PROD_COMBO,
        nombre: 'Combo x3',
        tipo: 'COMBO',
        estado: 'ACTIVO',
        controla_stock: false,
        stock_actual: dec(0),
        costo_promedio: dec(0),
        componentes: [{ componenteId: PROD_CERVEZA, cantidad: dec(3) }],
      },
    ]);

    await expect(
      servicio.registrar(CTX, { productoId: PROD_COMBO, cantidad: 1, clase: 'ROTURA' }),
    ).rejects.toMatchObject({ codigo: 'SIN_STOCK', estadoHttp: HttpStatus.CONFLICT });

    expect(productos.get(PROD_CERVEZA)!.stock_actual.toFixed(3)).toBe('2.000');
    expect(movimientos).toHaveLength(0);
  });

  it('calcula totales por clase y costo valorizado al listar mermas', async () => {
    const { servicio, modelo } = crearEntorno([]);
    const filas: MermaListadoFila[] = [
      {
        id: 'm1',
        fecha: new Date('2026-11-29T20:00:00Z'),
        tipo: 'MERMA',
        clase_ajuste: 'ROTURA',
        cantidad: dec(-2),
        costo_unitario: dec('12.5000'),
        motivo: 'Botella caída',
        turno_id: TURNO,
        producto: { id: PROD_CERVEZA, codigo: 'P01', nombre: 'Paceña', unidad_medida: { abreviatura: 'u' } },
        usuario: { persona: { nombres: 'Mariela', apellidos: 'Rojas' } },
        turno: { numero: 4 },
      },
      {
        id: 'm2',
        fecha: new Date('2026-11-29T20:15:00Z'),
        tipo: 'MERMA',
        clase_ajuste: 'ROTURA',
        cantidad: dec(-1),
        costo_unitario: dec('12.5000'),
        motivo: null,
        turno_id: TURNO,
        producto: { id: PROD_CERVEZA, codigo: 'P01', nombre: 'Paceña', unidad_medida: { abreviatura: 'u' } },
        usuario: { persona: { nombres: 'Mariela', apellidos: 'Rojas' } },
        turno: { numero: 4 },
      },
      {
        id: 'm3',
        fecha: new Date('2026-11-29T21:00:00Z'),
        tipo: 'CONSUMO_INTERNO',
        clase_ajuste: 'CORTESIA',
        cantidad: dec(-1),
        costo_unitario: dec('15.0000'),
        motivo: 'Mesa VIP',
        turno_id: TURNO,
        producto: { id: PROD_PAPAS, codigo: 'P02', nombre: 'Papas', unidad_medida: { abreviatura: 'u' } },
        usuario: { persona: { nombres: 'Jorge', apellidos: null } },
        turno: { numero: 4 },
      },
    ];
    modelo.listar.mockResolvedValue(filas);

    const res = await servicio.listar(CTX, { turnoId: TURNO });

    expect(res.totalRegistros).toBe(3);
    expect(res.totalUnidades).toBe(4);
    expect(res.totalCosto).toBe(52.5);

    const rotura = res.porClase.find((c) => c.clase === 'ROTURA');
    const cortesia = res.porClase.find((c) => c.clase === 'CORTESIA');
    const vencido = res.porClase.find((c) => c.clase === 'VENCIDO');
    expect(rotura).toEqual({ clase: 'ROTURA', cantidadRegistros: 2, unidades: 3, costoTotal: 37.5 });
    expect(cortesia).toEqual({ clase: 'CORTESIA', cantidadRegistros: 1, unidades: 1, costoTotal: 15 });
    expect(vencido).toEqual({ clase: 'VENCIDO', cantidadRegistros: 0, unidades: 0, costoTotal: 0 });
    expect(res.items[0]?.usuario).toBe('Mariela Rojas');
    expect(res.items[0]?.costoTotal).toBe(25);
  });

  it('ordena los productos para merma poniendo primero los más vendidos y calcula costo de combos', async () => {
    const { servicio, modelo } = crearEntorno([]);
    const catalogo: CatalogoMermaFila[] = [
      {
        id: PROD_PAPAS,
        codigo: 'P02',
        codigo_barras: null,
        nombre: 'Papas',
        tipo: 'SIMPLE',
        controla_stock: true,
        stock_actual: dec(10),
        costo_promedio: dec('8.0000'),
        categoria: { nombre: 'Snacks' },
        unidad_medida: { abreviatura: 'u' },
        imagen: null,
        componentes: [],
      },
      {
        id: PROD_CERVEZA,
        codigo: 'P01',
        codigo_barras: null,
        nombre: 'Paceña',
        tipo: 'SIMPLE',
        controla_stock: true,
        stock_actual: dec(30),
        costo_promedio: dec('10.0000'),
        categoria: { nombre: 'Cervezas' },
        unidad_medida: { abreviatura: 'u' },
        imagen: null,
        componentes: [],
      },
      {
        id: PROD_COMBO,
        codigo: 'C01',
        codigo_barras: null,
        nombre: 'Combo Junte',
        tipo: 'COMBO',
        controla_stock: false,
        stock_actual: dec(0),
        costo_promedio: dec(0),
        categoria: { nombre: 'Combos' },
        unidad_medida: { abreviatura: 'u' },
        imagen: null,
        componentes: [
          {
            cantidad: dec(2),
            componente: {
              id: PROD_CERVEZA,
              tipo: 'SIMPLE',
              controla_stock: true,
              stock_actual: dec(30),
              costo_promedio: dec('10.0000'),
            },
          },
          {
            cantidad: dec(1),
            componente: {
              id: PROD_PAPAS,
              tipo: 'SIMPLE',
              controla_stock: true,
              stock_actual: dec(10),
              costo_promedio: dec('8.0000'),
            },
          },
        ],
      },
    ];
    modelo.listarProductosParaMerma.mockResolvedValue({
      productos: catalogo,
      ventasPorProducto: new Map([
        [PROD_CERVEZA, 45],
        [PROD_COMBO, 12],
        [PROD_PAPAS, 5],
      ]),
    });

    const lista = await servicio.listarProductos(CTX);

    expect(lista.map((p) => p.id)).toEqual([PROD_CERVEZA, PROD_COMBO, PROD_PAPAS]);
    const combo = lista.find((p) => p.id === PROD_COMBO)!;
    expect(combo.costo).toBe(28);
    expect(combo.stock).toBe(10);
  });
});
