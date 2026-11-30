import type {
  ExportarBitacora,
  ExportarClientes,
  ExportarKardex,
  ExportarMermas,
  ExportarProductos,
} from '@taco/shared';
import { baseUrl } from '@/services/api';

function paramsDeObjeto(obj: Record<string, string | boolean | undefined>): string {
  const q = new URLSearchParams();
  for (const [clave, valor] of Object.entries(obj)) {
    if (valor === undefined || valor === '' || valor === false) continue;
    q.set(clave, typeof valor === 'boolean' ? '1' : valor);
  }
  return q.toString();
}

async function descargarBlob(ruta: string, nombrePorDefecto: string): Promise<void> {
  const respuesta = await fetch(`${baseUrl}${ruta}`, { credentials: 'include' });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => null);
    const mensaje =
      typeof cuerpo === 'object' && cuerpo && 'mensaje' in cuerpo && typeof cuerpo.mensaje === 'string'
        ? cuerpo.mensaje
        : 'No se pudo generar el archivo Excel.';
    throw new Error(mensaje);
  }
  const blob = await respuesta.blob();
  const disposition = respuesta.headers.get('Content-Disposition') ?? '';
  const coincide = /filename="([^"]+)"/.exec(disposition);
  const nombre = coincide?.[1] ?? nombrePorDefecto;
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

export function descargarProductosExcel(filtro: ExportarProductos): Promise<void> {
  const q = paramsDeObjeto({
    buscar: filtro.buscar,
    categoria: filtro.categoria,
    estado: filtro.estado,
    soloBajos: filtro.soloBajos,
  });
  return descargarBlob(`/exportar/productos.xlsx?${q}`, 'productos.xlsx');
}

export function descargarClientesExcel(filtro: ExportarClientes): Promise<void> {
  const q = paramsDeObjeto({ buscar: filtro.buscar });
  return descargarBlob(`/exportar/clientes.xlsx?${q}`, 'clientes.xlsx');
}

export function descargarBitacoraExcel(filtro: ExportarBitacora): Promise<void> {
  const q = paramsDeObjeto({
    usuarioId: filtro.usuarioId,
    accion: filtro.accion,
    entidad: filtro.entidad,
    desde: filtro.desde,
    hasta: filtro.hasta,
  });
  return descargarBlob(`/exportar/bitacora.xlsx?${q}`, 'bitacora.xlsx');
}

export function descargarProveedoresExcel(): Promise<void> {
  return descargarBlob('/exportar/proveedores.xlsx', 'proveedores.xlsx');
}

export function descargarComprasExcel(): Promise<void> {
  return descargarBlob('/exportar/compras.xlsx', 'compras.xlsx');
}

export function descargarKardexExcel(opciones: ExportarKardex): Promise<void> {
  const q = paramsDeObjeto({
    productoId: opciones.productoId,
    limite: opciones.limite?.toString(),
  });
  return descargarBlob(`/exportar/kardex.xlsx?${q}`, 'kardex.xlsx');
}

export function descargarMermasExcel(filtro: ExportarMermas): Promise<void> {
  const q = paramsDeObjeto({
    desde: filtro.desde,
    hasta: filtro.hasta,
    turnoId: filtro.turnoId,
    clase: filtro.clase,
    sucursalId: filtro.sucursalId,
  });
  return descargarBlob(q ? `/exportar/mermas.xlsx?${q}` : '/exportar/mermas.xlsx', 'mermas.xlsx');
}