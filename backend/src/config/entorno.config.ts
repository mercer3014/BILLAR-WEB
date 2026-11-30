import { z } from 'zod';

/** Variables de entorno validadas al arrancar: si falta algo, la API no inicia. */
const esquemaEntorno = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PUERTO: z.coerce.number().int().default(3020),
  DATABASE_URL: z.string().min(1),
  ORIGENES_PERMITIDOS: z.string().default('http://localhost:5190'),
  /** Secreto para firmar cookies (mínimo 32 caracteres) */
  SECRETO_COOKIES: z.string().min(32),
  /** Duración de la sesión por inactividad, en minutos */
  MINUTOS_SESION: z.coerce.number().int().default(720),
  /** Carpeta de subidas (fuera del código fuente). */
  // Relativo a la carpeta desde donde corre la API (backend/): queda en backend/subidas
  DIRECTORIO_SUBIDAS: z.string().default('subidas'),
  /**
   * Dominio de las cookies (p. ej. `billar.nickzar.online`) cuando el frontend y la API van en
   * subdominios distintos: así la cookie llega también a las fotos que el frontend sirve por proxy.
   */
  COOKIE_DOMINIO: z.string().trim().min(1).optional(),
});

export type Entorno = z.infer<typeof esquemaEntorno>;

export function validarEntorno(config: Record<string, unknown>): Entorno {
  const r = esquemaEntorno.safeParse(config);
  if (!r.success) {
    const faltan = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Configuración inválida: ${faltan}`);
  }
  return r.data;
}
