import type {
  AbrirMesa,
  AgregarItem,
  AnularItem,
  CobrarCuenta,
  CrearCuenta,
  DetalleCuenta,
  MetodoPagoDisponible,
  ProductoCatalogo,
  ResultadoAbrirMesa,
  ResultadoCobro,
  ResultadoCuentaCreada,
  ResultadoSesionMesa,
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
