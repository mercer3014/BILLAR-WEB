import { z } from 'zod';

/**
 * Reglas de cada tipo de campo. Las usan el backend (Zod) y el frontend
 * (filtro al teclear/pegar + teclado adecuado en móviles).
 *
 * `permitido`: caracteres que se pueden escribir (el frontend descarta el resto).
 * `inputMode`: teclado que se abre en teléfonos y tablets.
 */
export const CAMPOS = {
  /** Nombres de personas: letras (con tildes y ñ), espacios, apóstrofo, guion y punto (Mariela R.) */
  nombrePersona: { permitido: /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]/, inputMode: 'text', max: 80 },
  /** Nombres de cosas (mesa, producto, zona): letras, números, espacios y . , - & : / ( ) # ' */
  nombreCosa: { permitido: /[0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ .,\-&:/()#'ºª]/, inputMode: 'text', max: 120 },
  /** Códigos: letras mayúsculas, números y guion */
  codigo: { permitido: /[0-9A-Za-z-]/, inputMode: 'text', max: 30 },
  /** Solo dígitos: cantidades enteras, PIN, CI */
  entero: { permitido: /[0-9]/, inputMode: 'numeric', max: 9 },
  /** Montos: dígitos y una coma o punto decimal */
  monto: { permitido: /[0-9.,]/, inputMode: 'decimal', max: 13 },
  /** Teléfono boliviano: solo dígitos */
  telefono: { permitido: /[0-9]/, inputMode: 'tel', max: 8 },
  /** NIT o CI: dígitos */
  documento: { permitido: /[0-9]/, inputMode: 'numeric', max: 15 },
  /** Pasaporte, CEX u OTRO: alfanumérico con guion */
  documentoAlfanumerico: { permitido: /[0-9A-Za-z-]/, inputMode: 'text', max: 15 },
  /** Código de barras EAN/UPC: solo dígitos */
  codigoBarras: { permitido: /[0-9]/, inputMode: 'numeric', max: 30 },
  /** Complemento de CI (ej. 1A) */
  complemento: { permitido: /[0-9A-Za-z]/, inputMode: 'text', max: 5 },
  /** Texto libre corto (notas, motivos): sin < > { } ni caracteres de control */
  textoLibre: { permitido: /[^<>{}\\\u0000-\u001F\u007F]/, inputMode: 'text', max: 300 },
  correo: { permitido: /[0-9A-Za-z@._+-]/, inputMode: 'email', max: 160 },
  pin: { permitido: /[0-9]/, inputMode: 'numeric', max: 6 },
} as const satisfies Record<string, { permitido: RegExp; inputMode: string; max: number }>;

export type TipoCampo = keyof typeof CAMPOS;

/** Quita del texto los caracteres no permitidos para ese tipo de campo (uso: al teclear y al pegar). */
export function filtrarCampo(tipo: TipoCampo, valor: string): string {
  const regla = CAMPOS[tipo];
  let salida = '';
  for (const ch of valor) if (regla.permitido.test(ch)) salida += ch;
  if (tipo === 'telefono' && salida.startsWith('591') && salida.length > 8) {
    // Pegado con código de país (+591 7712-3456): se guarda solo el número local
    salida = salida.slice(3);
  }
  if (tipo === 'monto') {
    // Una sola marca decimal (la primera) y máximo 2 decimales
    const normal = salida.replace(',', '.');
    const [entero = '', ...resto] = normal.split('.');
    salida = resto.length ? `${entero}.${resto.join('').slice(0, 2)}` : entero;
  }
  return salida.slice(0, regla.max);
}

// ---------------------------------------------------------------------------
// Esquemas Zod equivalentes (el servidor nunca confía en el filtro del navegador)
// ---------------------------------------------------------------------------
const soloCon = (re: RegExp) => new RegExp(`^(?:${re.source})+$`, 'u');
const espaciosNormalizados = (v: string) => v.trim().replace(/\s+/g, ' ');

export const nombrePersonaSchema = z
  .string()
  .transform(espaciosNormalizados)
  .pipe(z.string().min(2, 'Mínimo 2 letras').max(80).regex(soloCon(CAMPOS.nombrePersona.permitido), 'Solo letras'));

export const nombreCosaSchema = z
  .string()
  .transform(espaciosNormalizados)
  .pipe(z.string().min(1, 'Requerido').max(120).regex(soloCon(CAMPOS.nombreCosa.permitido), 'Hay caracteres no permitidos'));

export const codigoSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.string().min(1, 'Requerido').max(30).regex(/^[0-9A-Z-]+$/, 'Solo letras, números y guion'));

export const telefonoSchema = z.string().trim().regex(/^[2-7]\d{6,7}$/, 'Teléfono de 7 u 8 dígitos');

export const documentoSchema = z.string().trim().regex(/^\d{4,15}$/, 'Solo números (4 a 15 dígitos)');

export const documentoAlfanumericoSchema = z
  .string()
  .trim()
  .regex(/^[0-9A-Za-z-]{4,15}$/, 'Documento alfanumérico (4 a 15 caracteres)');

export const complementoSchema = z.string().trim().toUpperCase().regex(/^[0-9A-Z]{1,5}$/, 'Complemento inválido');

export const textoLibreSchema = z
  .string()
  .transform(espaciosNormalizados)
  .pipe(z.string().max(300).regex(/^[^<>{}\\\u0000-\u001F\u007F]*$/u, 'Hay caracteres no permitidos'));

export const correoSchema = z.string().trim().toLowerCase().max(160).pipe(z.email('Correo inválido'));
