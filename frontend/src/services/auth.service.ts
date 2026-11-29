import type {
  CambiarClave,
  CambiarSucursal,
  Ingresar,
  IngresarPin,
  UsuarioActual,
  UsuarioPinDisponible,
} from '@taco/shared';
import { api } from '@/services/api';

export function ingresar(datos: Ingresar): Promise<UsuarioActual> {
  return api<UsuarioActual>('/auth/ingresar', { method: 'POST', body: datos });
}

export function ingresarPin(datos: IngresarPin): Promise<UsuarioActual> {
  return api<UsuarioActual>('/auth/ingresar-pin', { method: 'POST', body: datos });
}

export function usuariosPin(): Promise<UsuarioPinDisponible[]> {
  return api<UsuarioPinDisponible[]>('/auth/usuarios-pin');
}

export function yo(): Promise<UsuarioActual> {
  return api<UsuarioActual>('/auth/yo');
}

export function salir(): Promise<void> {
  // El cuerpo vacío hace que se envíe Content-Type: application/json, que la API exige al salir
  return api<void>('/auth/salir', { method: 'POST', body: {} });
}

export function cambiarClave(datos: CambiarClave): Promise<UsuarioActual> {
  return api<UsuarioActual>('/auth/cambiar-clave', { method: 'POST', body: datos });
}

export function cambiarSucursal(datos: CambiarSucursal): Promise<UsuarioActual> {
  return api<UsuarioActual>('/auth/cambiar-sucursal', { method: 'POST', body: datos });
}