/** Ruta pública para mostrar un archivo subido (el front puede proxyar `/api/v1` al backend). */
export function urlArchivo(id: string): string {
  return `/api/v1/archivos/${id}`;
}

/** Si la ruta es de demo (`/demo/...`), se sirve desde el front; si no, por id. */
export function urlImagenProducto(imagen: { id: string; ruta: string } | null | undefined): string | null {
  if (!imagen) return null;
  if (imagen.ruta.startsWith('/demo/')) return imagen.ruta;
  return urlArchivo(imagen.id);
}