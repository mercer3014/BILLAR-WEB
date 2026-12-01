import { z } from 'zod';

/**
 * Mensajes de validación de Zod en español para todo el sistema (API y pantallas).
 * Se importa primero desde index.ts para que se aplique antes de definir cualquier esquema.
 */
z.config(z.locales.es());

/** Mensajes más naturales que los del locale para los límites de números y textos. */
z.config({
  customError: (iss) => {
    if (iss.code === 'too_small' && iss.origin === 'number') {
      return iss.inclusive ? `Debe ser ${String(iss.minimum)} o más.` : `Debe ser mayor que ${String(iss.minimum)}.`;
    }
    if (iss.code === 'too_big' && iss.origin === 'number') {
      return iss.inclusive ? `Debe ser ${String(iss.maximum)} o menos.` : `Debe ser menor que ${String(iss.maximum)}.`;
    }
    if (iss.code === 'too_big' && iss.origin === 'string') return `Máximo ${String(iss.maximum)} caracteres.`;
    if (iss.code === 'too_small' && iss.origin === 'string' && Number(iss.minimum) > 1) {
      return `Mínimo ${String(iss.minimum)} caracteres.`;
    }
    return undefined;
  },
});
