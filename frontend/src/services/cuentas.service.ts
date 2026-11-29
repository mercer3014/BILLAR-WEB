import type {
  AbrirMesa,
  AgregarItem,
  AnularCuenta,
  AnularItem,
  CobrarCuenta,
  CrearCuenta,
  CrearDescuento,
  CuentaPorCobrar,
  DetalleCuenta,
  DividirCuenta,
  ResultadoDividirCuenta,
  MetodoPagoDisponible,
  PagoPorVerificar,
  ProductoCatalogo,
  RechazarPago,
  ResultadoAbrirMesa,
  ResultadoCobro,
  ResultadoCuentaAnulada,
  ResultadoCuentaCreada,
  ResultadoSesionMesa,
  ExtenderTiempo,
  ResultadoTraspaso,
  ResultadoVerificacionPago,
  TicketCobro,
  TicketReciente,
  TraspasarSesion,
} from '@taco/shared';
import { api } from '@/services/api';

export function abrirMesa(mesaId: string, datos: AbrirMesa): Promise<ResultadoAbrirMesa> {
  return api<ResultadoAbrirMesa>(`/mesas/${mesaId}/abrir`, { method: 'POST', body: datos });
}

export function crearCuenta(datos: CrearCuenta): Promise<ResultadoCuentaCreada> {
  return api<ResultadoCuentaCreada>('/cuentas', { method: 'POST', body: datos });
}

export function obtenerCuenta(cuentaId: string): Promise<DetalleCuenta> {
  return api<DetalleCuenta>(`/cuentas/${cuentaId}`);
}

// El cuerpo vacío hace que viaje como JSON, que la API exige en las escrituras
export function pausarSesion(sesionId: string): Promise<ResultadoSesionMesa> {
  return api<ResultadoSesionMesa>(`/sesiones-mesa/${sesionId}/pausar`, { method: 'POST', body: {} });
}

export function reanudarSesion(sesionId: string): Promise<ResultadoSesionMesa> {
  return api<ResultadoSesionMesa>(`/sesiones-mesa/${sesionId}/reanudar`, { method: 'POST', body: {} });
}

export function obtenerProductos(): Promise<ProductoCatalogo[]> {
  return api<ProductoCatalogo[]>('/productos');
}

export function agregarItem(cuentaId: string, datos: AgregarItem): Promise<DetalleCuenta> {
  return api<DetalleCuenta>(`/cuentas/${cuentaId}/items`, { method: 'POST', body: datos });
}

export function anularItem(cuentaId: string, itemId: string, datos: AnularItem): Promise<DetalleCuenta> {
  return api<DetalleCuenta>(`/cuentas/${cuentaId}/items/${itemId}/anular`, { method: 'POST', body: datos });
}

export function obtenerMetodosPago(): Promise<MetodoPagoDisponible[]> {
  return api<MetodoPagoDisponible[]>('/metodos-pago');
}

export function cobrarCuenta(cuentaId: string, datos: CobrarCuenta): Promise<ResultadoCobro> {
  return api<ResultadoCobro>(`/cuentas/${cuentaId}/cobrar`, { method: 'POST', body: datos });
}

export function aplicarDescuento(cuentaId: string, datos: CrearDescuento): Promise<DetalleCuenta> {
  return api<DetalleCuenta>(`/cuentas/${cuentaId}/descuentos`, { method: 'POST', body: datos });
}

export function dividirCuenta(cuentaId: string, datos: DividirCuenta): Promise<ResultadoDividirCuenta> {
  return api<ResultadoDividirCuenta>(`/cuentas/${cuentaId}/dividir`, { method: 'POST', body: datos });
}

export function anularCuenta(cuentaId: string, datos: AnularCuenta): Promise<ResultadoCuentaAnulada> {
  return api<ResultadoCuentaAnulada>(`/cuentas/${cuentaId}/anular`, { method: 'POST', body: datos });
}

export function traspasarSesion(sesionId: string, datos: TraspasarSesion): Promise<ResultadoTraspaso> {
  return api<ResultadoTraspaso>(`/sesiones-mesa/${sesionId}/traspasar`, { method: 'POST', body: datos });
}

export function extenderTiempoSesion(sesionId: string, datos: ExtenderTiempo): Promise<ResultadoSesionMesa> {
  return api<ResultadoSesionMesa>(`/sesiones-mesa/${sesionId}/extender-tiempo`, { method: 'POST', body: datos });
}

export function obtenerPorCobrar(): Promise<CuentaPorCobrar[]> {
  return api<CuentaPorCobrar[]>('/cuentas/por-cobrar');
}

export function obtenerPagosPendientes(): Promise<PagoPorVerificar[]> {
  return api<PagoPorVerificar[]>('/pagos/pendientes');
}

export function confirmarPago(pagoId: string): Promise<ResultadoVerificacionPago> {
  return api<ResultadoVerificacionPago>(`/pagos/${pagoId}/confirmar`, { method: 'POST', body: {} });
}

export function rechazarPago(pagoId: string, datos: RechazarPago): Promise<ResultadoVerificacionPago> {
  return api<ResultadoVerificacionPago>(`/pagos/${pagoId}/rechazar`, { method: 'POST', body: datos });
}

/** Primera copia del ticket */
export function imprimirTicket(cuentaId: string): Promise<TicketCobro> {
  return api<TicketCobro>(`/cuentas/${cuentaId}/ticket`, { method: 'POST', body: {} });
}

export function reimprimirTicket(cuentaId: string): Promise<TicketCobro> {
  return api<TicketCobro>(`/cuentas/${cuentaId}/ticket/reimprimir`, { method: 'POST', body: {} });
}

export function obtenerTicketsRecientes(): Promise<TicketReciente[]> {
  return api<TicketReciente[]>('/comprobantes');
}
