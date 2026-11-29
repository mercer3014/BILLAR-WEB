import type {
  AsignacionUsuario,
  CambiarPin,
  CrearUsuario,
  EstadoUsuarioEntrada,
  GuardarRol,
  RolDetalle,
  UsuarioAdministrado,
} from '@taco/shared';
import { api } from '@/services/api';

export function listarUsuarios(): Promise<UsuarioAdministrado[]> {
  return api<UsuarioAdministrado[]>('/usuarios');
}

export function crearUsuario(datos: CrearUsuario): Promise<UsuarioAdministrado> {
  return api<UsuarioAdministrado>('/usuarios', { method: 'POST', body: datos });
}

export function actualizarAsignacionUsuario(id: string, datos: AsignacionUsuario): Promise<UsuarioAdministrado> {
  return api<UsuarioAdministrado>(`/usuarios/${id}/asignacion`, { method: 'PATCH', body: datos });
}

export function cambiarEstadoUsuario(id: string, datos: EstadoUsuarioEntrada): Promise<UsuarioAdministrado> {
  return api<UsuarioAdministrado>(`/usuarios/${id}/estado`, { method: 'PATCH', body: datos });
}

export function cambiarPinUsuario(id: string, datos: CambiarPin): Promise<void> {
  return api<void>(`/usuarios/${id}/pin`, { method: 'POST', body: datos });
}

export function forzarCambioClaveUsuario(id: string): Promise<void> {
  return api<void>(`/usuarios/${id}/forzar-cambio-clave`, { method: 'POST', body: {} });
}

export function desbloquearUsuario(id: string): Promise<void> {
  return api<void>(`/usuarios/${id}/desbloquear`, { method: 'POST', body: {} });
}

export function listarRoles(): Promise<RolDetalle[]> {
  return api<RolDetalle[]>('/roles');
}

export function crearRol(datos: GuardarRol): Promise<RolDetalle> {
  return api<RolDetalle>('/roles', { method: 'POST', body: datos });
}

export function actualizarRol(id: string, datos: GuardarRol): Promise<RolDetalle> {
  return api<RolDetalle>(`/roles/${id}`, { method: 'PUT', body: datos });
}

export function eliminarRol(id: string): Promise<void> {
  return api<void>(`/roles/${id}`, { method: 'DELETE' });
}