'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import type { MarcaNegocio } from '@taco/shared';
import { obtenerMarcaNegocio } from '@/services/sucursales.service';

/**
 * Logo y nombre comercial del negocio. Con sesión se leen de la API; además se recuerdan
 * en este equipo para que la pantalla de ingreso (sin sesión) muestre el mismo logo.
 */

export const CLAVE_MARCA_NEGOCIO = ['organizacion', 'marca'] as const;
export const NOMBRE_POR_DEFECTO = 'Billar El Junte';
export const LOGO_POR_DEFECTO = '/demo/logo-el-junte.png';

const CLAVE_LOCAL = 'taco.marca-negocio';
/** Lado del logo que se guarda en el equipo (basta para 72 px en pantallas densas) */
const LADO_RECORDADO = 160;

export type MarcaRecordada = {
  nombre: string;
  logoId: string | null;
  /** data URL del logo reducido, o nulo si se usa el de por defecto */
  logo: string | null;
};

const oyentes = new Set<() => void>();
let ultimo: { crudo: string | null; valor: MarcaRecordada | null } = { crudo: null, valor: null };

function leerRecordada(): MarcaRecordada | null {
  let crudo: string | null = null;
  try {
    crudo = localStorage.getItem(CLAVE_LOCAL);
  } catch {
    return null;
  }
  if (crudo === ultimo.crudo) return ultimo.valor;
  let valor: MarcaRecordada | null = null;
  try {
    const dato = crudo ? (JSON.parse(crudo) as Partial<MarcaRecordada>) : null;
    if (dato && typeof dato.nombre === 'string') {
      valor = {
        nombre: dato.nombre,
        logoId: typeof dato.logoId === 'string' ? dato.logoId : null,
        logo: typeof dato.logo === 'string' && dato.logo.startsWith('data:image/') ? dato.logo : null,
      };
    }
  } catch {
    valor = null;
  }
  ultimo = { crudo, valor };
  return valor;
}

function recordar(m: MarcaRecordada): void {
  try {
    localStorage.setItem(CLAVE_LOCAL, JSON.stringify(m));
  } catch {
    // Sin espacio o en modo privado: el ingreso mostrará el logo por defecto
  }
  oyentes.forEach((f) => f());
}

function suscribir(f: () => void) {
  oyentes.add(f);
  const alAlmacenar = (e: StorageEvent) => {
    if (e.key === CLAVE_LOCAL) f();
  };
  window.addEventListener('storage', alAlmacenar);
  return () => {
    oyentes.delete(f);
    window.removeEventListener('storage', alAlmacenar);
  };
}

/** La marca recordada en este equipo (para el ingreso, que no tiene sesión). */
export function useMarcaRecordada(): MarcaRecordada | null {
  return useSyncExternalStore(suscribir, leerRecordada, () => null);
}

/** Reduce el logo a un PNG pequeño para guardarlo en el equipo. */
async function logoReducido(url: string): Promise<string | null> {
  const respuesta = await fetch(url, { credentials: 'include' });
  if (!respuesta.ok) return null;
  const objeto = URL.createObjectURL(await respuesta.blob());
  try {
    const imagen = await new Promise<HTMLImageElement>((resolver, rechazar) => {
      const img = new Image();
      img.onload = () => resolver(img);
      img.onerror = () => rechazar(new Error('Imagen no válida'));
      img.src = objeto;
    });
    const escala = Math.min(1, LADO_RECORDADO / Math.max(imagen.naturalWidth, imagen.naturalHeight, 1));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(imagen.naturalWidth * escala));
    lienzo.height = Math.max(1, Math.round(imagen.naturalHeight * escala));
    const ctx = lienzo.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objeto);
  }
}

/** Marca del negocio desde la API (requiere sesión). La deja recordada en el equipo. */
export function useMarcaNegocio(habilitado = true) {
  const consulta = useQuery({
    queryKey: CLAVE_MARCA_NEGOCIO,
    queryFn: obtenerMarcaNegocio,
    enabled: habilitado,
    staleTime: 10 * 60_000,
  });
  const datos = consulta.data;

  useEffect(() => {
    if (!datos) return;
    const previa = leerRecordada();
    if (previa && previa.nombre === datos.nombreComercial && previa.logoId === datos.logoId) return;
    let vigente = true;
    void (async () => {
      let logo: string | null = null;
      if (datos.logoUrl) {
        try {
          logo = await logoReducido(datos.logoUrl);
        } catch {
          logo = null;
        }
      }
      if (vigente) recordar({ nombre: datos.nombreComercial, logoId: datos.logoId, logo });
    })();
    return () => {
      vigente = false;
    };
  }, [datos]);

  return consulta;
}

/** Lo que se pinta: con sesión, lo de la API; sin sesión, lo recordado; si no hay nada, el logo de fábrica. */
export function useMarcaVisible(conSesion: boolean): { nombre: string; logo: string; propio: boolean } {
  const recordada = useMarcaRecordada();
  const { data } = useMarcaNegocio(conSesion);
  const marca: MarcaNegocio | null = conSesion ? (data ?? null) : null;
  const nombre = marca?.nombreComercial ?? recordada?.nombre ?? NOMBRE_POR_DEFECTO;
  const logoPropio = marca ? marca.logoUrl : (recordada?.logo ?? null);
  return { nombre, logo: logoPropio ?? LOGO_POR_DEFECTO, propio: Boolean(logoPropio) };
}
