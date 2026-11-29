import { HttpStatus, Injectable } from '@nestjs/common';
import type { GuardarProveedor, ProveedorFicha } from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { Prisma } from '../generated/prisma/client.js';
import { ProveedoresModel, type OperacionesProveedor, type ProveedorFila } from '../models/proveedores.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';

/** CAPA SERVICE: ficha de proveedores de la sucursal. */
@Injectable()
export class ProveedoresService {
  constructor(
    private readonly proveedores: ProveedoresModel,
    private readonly bitacora: BitacoraService,
  ) {}

  async listar(ctx: ContextoSolicitud): Promise<ProveedorFicha[]> {
    const filas = await this.proveedores.listar(ctx.sucursalId);
    return filas.map(aFicha);
  }

  async crear(ctx: ContextoSolicitud, d: GuardarProveedor): Promise<ProveedorFicha> {
    const ficha = await this.proveedores.transaccion(ctx.sucursalId, async (op) => {
      const creado = await op.crear(datosDe(d));
      await this.vincular(op, creado.id, d);
      const fila = await op.buscar(creado.id);
      if (!fila) throw new NoEncontrado('El proveedor');
      return aFicha(fila);
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'crear_proveedor',
      entidad: 'proveedor',
      entidad_id: ficha.id,
      descripcion: ficha.razonSocial,
    });
    return ficha;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: GuardarProveedor): Promise<ProveedorFicha> {
    const ficha = await this.proveedores.transaccion(ctx.sucursalId, async (op) => {
      const ok = await op.actualizar(id, datosDe(d));
      if (!ok) throw new NoEncontrado('El proveedor');
      await this.vincular(op, id, d);
      const fila = await op.buscar(id);
      if (!fila) throw new NoEncontrado('El proveedor');
      return aFicha(fila);
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'editar_proveedor',
      entidad: 'proveedor',
      entidad_id: id,
      descripcion: ficha.razonSocial,
    });
    return ficha;
  }

  async eliminar(ctx: ContextoSolicitud, id: string): Promise<{ id: string }> {
    await this.proveedores.transaccion(ctx.sucursalId, async (op) => {
      const actual = await op.buscar(id);
      if (!actual) throw new NoEncontrado('El proveedor');
      if (await op.tieneSaldoPendiente(id)) {
        throw new ErrorNegocio(
          'PROVEEDOR_CON_SALDO',
          'El proveedor tiene compras con saldo pendiente. No se puede eliminar.',
          HttpStatus.CONFLICT,
        );
      }
      const ok = await op.eliminar(id, new Date());
      if (!ok) throw new NoEncontrado('El proveedor');
    });
    await this.bitacora.registrar(ctx, {
      modulo: 'inventario',
      accion: 'eliminar_proveedor',
      entidad: 'proveedor',
      entidad_id: id,
      descripcion: 'Proveedor eliminado',
    });
    return { id };
  }

  private async vincular(op: OperacionesProveedor, proveedorId: string, d: GuardarProveedor): Promise<void> {
    const filas = d.productos ?? [];
    if (filas.length === 0) {
      await op.reemplazarProductos(proveedorId, []);
      return;
    }
    const ids = filas.map((f) => f.productoId);
    const encontrados = await op.idsDeProductos(ids);
    if (encontrados.length !== new Set(ids).size) throw new NoEncontrado('Un producto del proveedor');
    for (const fila of filas) {
      if (fila.presentacionId && !(await op.presentacionDelProducto(fila.productoId, fila.presentacionId))) {
        throw new NoEncontrado('La presentación');
      }
    }
    await op.reemplazarProductos(
      proveedorId,
      filas.map((f) => ({
        productoId: f.productoId,
        costo: new Prisma.Decimal(f.costoReferencial),
        presentacionId: f.presentacionId ?? null,
      })),
    );
  }
}

function datosDe(d: GuardarProveedor) {
  return {
    razon_social: d.razonSocial,
    nit: vacio(d.nit),
    contacto: vacio(d.contacto),
    telefono: vacio(d.telefono),
    correo: vacio(d.correo),
    direccion: vacio(d.direccion),
    dias_credito: d.diasCredito ?? 0,
    estado: 'ACTIVO' as const,
  };
}

function aFicha(p: ProveedorFila): ProveedorFicha {
  return {
    id: p.id,
    razonSocial: p.razon_social,
    nit: p.nit,
    contacto: p.contacto,
    telefono: p.telefono,
    correo: p.correo,
    direccion: p.direccion,
    diasCredito: p.dias_credito,
    estado: p.estado,
    productos: p.productos.map((f) => ({
      productoId: f.producto_id,
      nombre: f.producto.nombre,
      costoReferencial: Number(f.costo_referencial),
      presentacionId: f.presentacion_id,
    })),
  };
}

function vacio(valor: string | null | undefined): string | null {
  if (valor == null) return null;
  const texto = valor.trim();
  return texto.length > 0 ? texto : null;
}
