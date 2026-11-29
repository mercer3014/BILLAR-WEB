import type { ArchivoListado, ArchivoSubido, UsoArchivo } from '@taco/shared';
import { baseUrl } from '@/services/api';

export function listarMisImagenes(uso: UsoArchivo): Promise<ArchivoListado[]> {
  const params = new URLSearchParams({ uso });
  return fetch(`${baseUrl}/archivos?${params}`, { credentials: 'include', headers: { Accept: 'application/json' } }).then(
    async (r) => {
      if (!r.ok) throw new Error('No se pudieron cargar tus imágenes.');
      return (await r.json()) as ArchivoListado[];
    },
  );
}

export async function subirImagen(uso: UsoArchivo, archivo: File): Promise<ArchivoSubido> {
  const datos = new FormData();
  datos.append('archivo', archivo);
  const params = new URLSearchParams({ uso });
  const respuesta = await fetch(`${baseUrl}/archivos?${params}`, {
    method: 'POST',
    credentials: 'include',
    body: datos,
  });
  if (!respuesta.ok) {
    let mensaje = 'No se pudo subir la imagen.';
    try {
      const cuerpo = (await respuesta.json()) as { mensaje?: string };
      if (cuerpo.mensaje) mensaje = cuerpo.mensaje;
    } catch {
      /* ignorar */
    }
    throw new Error(mensaje);
  }
  return (await respuesta.json()) as ArchivoSubido;
}