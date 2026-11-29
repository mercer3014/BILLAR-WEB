import {
  Atkinson_Hyperlegible_Next,
  Bricolage_Grotesque,
  Chivo_Mono,
} from 'next/font/google';

export const fuenteTitulo = Bricolage_Grotesque({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fuente-titulo',
  weight: ['200', '400', '600', '700', '800'],
});

export const fuenteTexto = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fuente-texto',
  weight: ['400', '700'],
});

export const fuenteCifras = Chivo_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fuente-cifras',
  weight: ['400', '500', '700'],
});

export const clasesFuentes = `${fuenteTitulo.variable} ${fuenteTexto.variable} ${fuenteCifras.variable}`;