import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';

/* Paleta «Tinta de caja»: IBM Plex Sans para la interfaz y títulos (una sola descarga), IBM Plex Mono para montos y códigos. */
export const fuenteTexto = IBM_Plex_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fuente-texto',
  weight: ['400', '500', '600', '700'],
});

export const fuenteCifras = IBM_Plex_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fuente-cifras',
  weight: ['400', '500', '700'],
});

export const clasesFuentes = `${fuenteTexto.variable} ${fuenteCifras.variable}`;
