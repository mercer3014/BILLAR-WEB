import type { CodigoPermiso } from './permisos.js';

/**
 * Umbrales de "plata quieta". Están juntos para cambiarlos sin buscarlos en el servicio.
 * Las comparaciones son estrictas ("más de"), salvo la reserva: al cumplirse la tolerancia ya no llegó.
 */

/** Partida fija o prepago excedida: aviso a partir de este exceso, urgente al llegar al siguiente. */
export const MINUTOS_TIEMPO_VENCIDO_AVISO = 10;
export const MINUTOS_TIEMPO_VENCIDO_URGENTE = 30;

/** Partida en juego, sin consumo y sin pausas. */
export const MINUTOS_MESA_SIN_MOVIMIENTO = 3 * 60;

/** Cuenta abierta sin mesa (mostrador o división). */
export const MINUTOS_CUENTA_SIN_MESA = 60;

/** Gracia después de la hora citada. Pasada esa gracia, la reserva sigue sin abrir. */
export const MINUTOS_TOLERANCIA_RESERVA = 15;

/** QR o transferencia sin confirmar. */
export const MINUTOS_PAGO_POR_VERIFICAR = 30;

/** Turno que sigue abierto. */
export const HORAS_CAJA_ABIERTA = 14;

/** La campana y el panel vuelven a pedir datos con esta cadencia, además de los eventos en vivo. */
export const REFRESCO_ALERTAS_MS = 60_000;

/** Quien cobra ve tiempo vencido, mesa quieta, cuentas sin mesa, reservas y pagos por verificar. */
export const PERMISOS_VER_ALERTAS_OPERATIVAS = ['cuentas.cobrar'] as const satisfies readonly CodigoPermiso[];

/** Stock bajo: inventario o catálogo. */
export const PERMISOS_VER_ALERTAS_STOCK = ['inventario.ajustar', 'productos.editar'] as const satisfies readonly CodigoPermiso[];

/** Caja abierta de más: quien abre la caja o quien ve el esperado. */
export const PERMISOS_VER_ALERTAS_CAJA = ['caja.abrir_cerrar', 'caja.ver_esperado'] as const satisfies readonly CodigoPermiso[];

/** Basta uno de estos para abrir GET /alertas. El servicio después recorta la lista. */
export const PERMISOS_ENTRAR_ALERTAS = [
  ...PERMISOS_VER_ALERTAS_OPERATIVAS,
  ...PERMISOS_VER_ALERTAS_STOCK,
  ...PERMISOS_VER_ALERTAS_CAJA,
] as const satisfies readonly CodigoPermiso[];
