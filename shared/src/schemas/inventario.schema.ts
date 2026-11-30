import { z } from 'zod';
import { codigoSchema, nombreCosaSchema, textoLibreSchema } from './campos.schema.js';
import { idSchema } from './comunes.schema.js';

/**
 * Contratos de productos, inventario, compras y proveedores.
 * Los precios los valida el servidor; el navegador usa los mismos esquemas.
 */

export const TIPOS_PRODUCTO = ['SIMPLE', 'COMBO', 'PREPARADO', 'SERVICIO'] as const;
export type TipoProductoApi = (typeof TIPOS_PRODUCTO)[number];

export const CLASES_AJUSTE = ['MERMA', 'ROTURA', 'CONSUMO_INTERNO', 'ENTRADA', 'SALIDA'] as const;
export type ClaseAjuste = (typeof CLASES_AJUSTE)[number];

export const MAX_ITEMS_COMPRA = 40;
export const MAX_LINEAS_CONTEO = 500;
export const MAX_COMPONENTES = 30;
export const PRECIO_MAXIMO = 9_999_999.99;

const dosDecimales = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;

/** Precio o costo de catálogo: 2 decimales y cabe en numeric(12,2) y en el costo de 4 decimales. */
export const precioProductoSchema = z
  .number()
  .nonnegative()
  .max(PRECIO_MAXIMO)
  .refine(dosDecimales, 'Máximo 2 decimales');

const cantidadPositiva = z.number().int().min(1).max(999_999);
const cantidadNoNegativa = z.number().int().min(0).max(999_999);

const codigoOpcional = z.union([z.literal(''), codigoSchema]).nullish();
const codigoBarrasOpcional = z
  .union([z.literal(''), z.string().trim().regex(/^\d+$/, 'Solo dígitos en el código de barras')])
  .nullish();
const textoOpcional = z.union([z.literal(''), textoLibreSchema]).nullish();

export const componenteProductoSchema = z.strictObject({
  productoId: idSchema,
  cantidad: cantidadPositiva,
});

export const presentacionProductoSchema = z.strictObject({
  nombre: nombreCosaSchema.pipe(z.string().max(60, 'Máximo 60 caracteres')),
  factor: cantidadPositiva,
  codigoBarras: codigoBarrasOpcional,
});

interface Composicion {
  tipo: TipoProductoApi;
  componentes?: { productoId: string }[];
  presentaciones?: { nombre: string }[];
}

const esCompuesto = (tipo: TipoProductoApi) => tipo === 'COMBO' || tipo === 'PREPARADO';

function conReglasDeProducto<T extends z.ZodType<Composicion>>(esquema: T) {
  return esquema
    .refine(
      (d) => new Set((d.componentes ?? []).map((c) => c.productoId)).size === (d.componentes ?? []).length,
      { path: ['componentes'], message: 'Hay componentes repetidos' },
    )
    .refine((d) => !esCompuesto(d.tipo) || (d.componentes?.length ?? 0) > 0, {
      path: ['componentes'],
      message: 'Agrega al menos un componente',
    })
    .refine((d) => esCompuesto(d.tipo) || (d.componentes?.length ?? 0) === 0, {
      path: ['componentes'],
      message: 'Solo los combos y preparados llevan componentes',
    })
    .refine(
      (d) => {
        const nombres = (d.presentaciones ?? []).map((p) => p.nombre.toLocaleLowerCase('es'));
        return new Set(nombres).size === nombres.length;
      },
      { path: ['presentaciones'], message: 'Hay presentaciones repetidas' },
    );
}

const camposProducto = {
  codigo: codigoSchema,
  codigoBarras: codigoBarrasOpcional,
  nombre: nombreCosaSchema,
  descripcion: textoOpcional,
  categoriaId: idSchema,
  unidadMedidaId: idSchema,
  tipo: z.enum(TIPOS_PRODUCTO),
  precio: precioProductoSchema,
  controlaStock: z.boolean(),
  vaABarra: z.boolean().optional(),
  stockMinimo: cantidadNoNegativa,
  imagenId: idSchema.nullish(),
  componentes: z.array(componenteProductoSchema).max(MAX_COMPONENTES).optional(),
  presentaciones: z.array(presentacionProductoSchema).max(10).optional(),
};

export const crearProductoSchema = conReglasDeProducto(
  z.strictObject({ ...camposProducto, costo: precioProductoSchema }),
);

export const actualizarProductoSchema = conReglasDeProducto(
  z.strictObject({
    ...camposProducto,
    /** Solo se aplica si el stock está en cero. Con stock, el costo lo fijan las compras. */
    costo: precioProductoSchema.optional(),
    estado: z.enum(['ACTIVO', 'INACTIVO']),
    version: z.number().int().min(1),
  }),
);

export const eliminarProductoSchema = z.strictObject({
  version: z.number().int().min(1),
});

export const guardarCategoriaSchema = z.strictObject({
  nombre: nombreCosaSchema.pipe(z.string().max(60, 'Máximo 60 caracteres')),
  orden: z.number().int().min(0).max(9999).optional(),
});

export const buscarFichasSchema = z.object({
  buscar: z.string().trim().max(100).optional(),
  categoria: z
    .union([z.literal(''), idSchema])
    .optional()
    .transform((v) => v || undefined),
  estado: z.enum(['ACTIVO', 'INACTIVO', 'TODOS']).optional(),
});

export const kardexQuerySchema = z.object({
  limite: z.coerce.number().int().min(1).max(500).optional(),
});

export const ajusteInventarioSchema = z.strictObject({
  productoId: idSchema,
  clase: z.enum(CLASES_AJUSTE),
  cantidad: cantidadPositiva,
  motivo: textoLibreSchema.pipe(z.string().min(3, 'Escribe el motivo').max(200)),
});

export const conteoInventarioSchema = z
  .strictObject({
    observacion: textoLibreSchema.pipe(z.string().max(300)).optional(),
    lineas: z
      .array(
        z.strictObject({
          productoId: idSchema,
          stockContado: cantidadNoNegativa,
        }),
      )
      .min(1)
      .max(MAX_LINEAS_CONTEO),
  })
  .refine((d) => new Set(d.lineas.map((l) => l.productoId)).size === d.lineas.length, {
    path: ['lineas'],
    message: 'Hay productos repetidos en el conteo',
  });

const productoProveedorSchema = z.strictObject({
  productoId: idSchema,
  costoReferencial: precioProductoSchema,
  presentacionId: idSchema.nullish(),
});

export const guardarProveedorSchema = z
  .strictObject({
    razonSocial: nombreCosaSchema.pipe(z.string().max(160, 'Máximo 160 caracteres')),
    nit: z.union([z.literal(''), z.string().trim().regex(/^\d{4,15}$/, 'Solo números (4 a 15 dígitos)')]).nullish(),
    contacto: z.union([z.literal(''), nombreCosaSchema]).nullish(),
    telefono: z.union([z.literal(''), z.string().trim().regex(/^[2-7]\d{6,7}$/, 'Teléfono de 7 u 8 dígitos')]).nullish(),
    correo: z.union([z.literal(''), z.string().trim().toLowerCase().pipe(z.email('Correo inválido'))]).nullish(),
    direccion: textoOpcional,
    diasCredito: z.number().int().min(0).max(365).optional(),
    productos: z.array(productoProveedorSchema).max(100).optional(),
  })
  .refine((d) => new Set((d.productos ?? []).map((p) => p.productoId)).size === (d.productos ?? []).length, {
    path: ['productos'],
    message: 'Hay productos repetidos',
  });

export const itemCompraSchema = z.strictObject({
  productoId: idSchema,
  presentacionId: idSchema.nullish(),
  cantidad: cantidadPositiva,
  costoUnitario: precioProductoSchema,
});

export const registrarCompraSchema = z.strictObject({
  proveedorId: idSchema,
  numeroDocumento: codigoOpcional,
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'),
  condicion: z.enum(['CONTADO', 'CREDITO']),
  descuento: precioProductoSchema.optional(),
  items: z.array(itemCompraSchema).min(1).max(MAX_ITEMS_COMPRA),
});

export const anularCompraSchema = z.strictObject({
  motivo: textoLibreSchema.pipe(z.string().min(3, 'Escribe el motivo').max(300)),
});

export type ComponenteProductoInput = z.infer<typeof componenteProductoSchema>;
export type PresentacionProductoInput = z.infer<typeof presentacionProductoSchema>;
export type CrearProducto = z.infer<typeof crearProductoSchema>;
export type ActualizarProducto = z.infer<typeof actualizarProductoSchema>;
export type EliminarProducto = z.infer<typeof eliminarProductoSchema>;
export type GuardarCategoria = z.infer<typeof guardarCategoriaSchema>;
export type BuscarFichas = z.infer<typeof buscarFichasSchema>;
export type AjusteInventario = z.infer<typeof ajusteInventarioSchema>;
export type ConteoInventario = z.infer<typeof conteoInventarioSchema>;
export type GuardarProveedor = z.infer<typeof guardarProveedorSchema>;
export type RegistrarCompra = z.infer<typeof registrarCompraSchema>;
export type AnularCompra = z.infer<typeof anularCompraSchema>;

// ---------------------------------------------------------------------------
// Respuestas de la API
// ---------------------------------------------------------------------------

export interface ComponenteProductoApi {
  productoId: string;
  codigo: string;
  nombre: string;
  cantidad: number;
}

export interface PresentacionApi {
  id: string;
  nombre: string;
  factor: number;
  codigoBarras: string | null;
}

export interface FichaProducto {
  id: string;
  codigo: string;
  codigoBarras: string | null;
  nombre: string;
  descripcion: string | null;
  tipo: TipoProductoApi;
  precio: number;
  /** Costo promedio. Con stock solo cambia al comprar. */
  costo: number;
  controlaStock: boolean;
  vaABarra: boolean;
  stock: number;
  stockMinimo: number;
  categoria: { id: string; nombre: string };
  unidad: { id: string; codigo: string; nombre: string; abreviatura: string };
  imagenId: string | null;
  imagen: string | null;
  /** URL para `<img>`: demo en `/demo/...` o subida en `/api/v1/archivos/:id`. */
  imagenUrl: string | null;
  estado: 'ACTIVO' | 'INACTIVO';
  version: number;
  componentes: ComponenteProductoApi[];
  presentaciones: PresentacionApi[];
}

export interface CategoriaProductoApi {
  id: string;
  nombre: string;
  orden: number;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface UnidadMedidaApi {
  id: string;
  codigo: string;
  nombre: string;
  abreviatura: string;
}

export interface AlertaStock {
  id: string;
  codigo: string;
  nombre: string;
  stock: number;
  stockMinimo: number;
  categoria: string;
}

export type TipoMovimientoInventarioApi =
  | 'COMPRA'
  | 'VENTA'
  | 'ANULACION_VENTA'
  | 'ANULACION_COMPRA'
  | 'AJUSTE_ENTRADA'
  | 'AJUSTE_SALIDA'
  | 'MERMA'
  | 'CONTEO'
  | 'CONSUMO_INTERNO';

export interface LineaKardex {
  id: string;
  fecha: string;
  tipo: TipoMovimientoInventarioApi;
  cantidad: number;
  costoUnitario: number;
  saldoResultante: number;
  motivo: string | null;
}

export interface ResultadoAjuste {
  productoId: string;
  stock: number;
  costo: number;
  tipo: TipoMovimientoInventarioApi;
}

export interface LineaConteoResultado {
  productoId: string;
  nombre: string;
  stockSistema: number;
  stockContado: number;
  diferencia: number;
}

export interface ResultadoConteo {
  id: string;
  numero: number;
  lineas: LineaConteoResultado[];
}

export interface ProductoProveedorApi {
  productoId: string;
  nombre: string;
  costoReferencial: number;
  presentacionId: string | null;
}

export interface ProveedorFicha {
  id: string;
  razonSocial: string;
  nit: string | null;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  diasCredito: number;
  estado: 'ACTIVO' | 'INACTIVO';
  productos: ProductoProveedorApi[];
}

export interface ItemCompraApi {
  id: string;
  productoId: string;
  nombre: string;
  presentacionId: string | null;
  cantidad: number;
  factor: number;
  cantidadBase: number;
  costoUnitario: number;
  subtotal: number;
}

export interface CompraDetalle {
  id: string;
  numero: number;
  fecha: string;
  numeroDocumento: string | null;
  condicion: 'CONTADO' | 'CREDITO';
  subtotal: number;
  descuento: number;
  total: number;
  saldo: number;
  estado: 'REGISTRADA' | 'ANULADA';
  motivoAnulacion: string | null;
  proveedor: { id: string; razonSocial: string };
  items: ItemCompraApi[];
}
