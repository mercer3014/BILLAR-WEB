import { z } from 'zod';

/**
 * Mensajes de validación de Zod en español para todo el sistema (API y pantallas).
 * Se importa primero desde index.ts para que se aplique antes de definir cualquier esquema.
 */
z.config(z.locales.es());
