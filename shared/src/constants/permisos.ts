/**
 * Catálogo de permisos. El código es estable (se guarda en la base y se usa en @Requiere()).
 * tipo: BOOLEANO (sí/no), PORCENTAJE (límite), MONTO (límite en Bs), ALCANCE (SUCURSAL | TODAS)
 */
export type TipoValorPermiso = 'BOOLEANO' | 'PORCENTAJE' | 'MONTO' | 'ALCANCE';

export interface DefinicionPermiso {
  codigo: string;
  modulo: string;
  descripcion: string;
  tipo: TipoValorPermiso;
}

export const PERMISOS = [
  // Salón
  { codigo: 'mesas.abrir', modulo: 'salon', descripcion: 'Abrir, pausar y traspasar mesas', tipo: 'BOOLEANO' },
  { codigo: 'cuentas.agregar_item', modulo: 'salon', descripcion: 'Agregar consumo a una cuenta', tipo: 'BOOLEANO' },
  { codigo: 'cuentas.anular_item', modulo: 'salon', descripcion: 'Anular un ítem', tipo: 'BOOLEANO' },
  { codigo: 'cuentas.anular', modulo: 'salon', descripcion: 'Anular una cuenta completa sin cobrarla', tipo: 'BOOLEANO' },
  { codigo: 'cuentas.descuento', modulo: 'salon', descripcion: 'Dar descuento (límite en %)', tipo: 'PORCENTAJE' },
  { codigo: 'cuentas.cobrar', modulo: 'salon', descripcion: 'Cobrar cuentas', tipo: 'BOOLEANO' },
  { codigo: 'cuentas.fiar', modulo: 'salon', descripcion: 'Dejar cuentas a crédito (fiado)', tipo: 'BOOLEANO' },
  { codigo: 'comprobantes.reimprimir', modulo: 'salon', descripcion: 'Reimprimir tickets', tipo: 'BOOLEANO' },
  { codigo: 'reservas.gestionar', modulo: 'salon', descripcion: 'Crear y cancelar reservas', tipo: 'BOOLEANO' },
  { codigo: 'barra.ver', modulo: 'salon', descripcion: 'Ver y operar la pantalla de barra', tipo: 'BOOLEANO' },
  // Caja
  { codigo: 'caja.abrir_cerrar', modulo: 'caja', descripcion: 'Abrir y cerrar su turno de caja', tipo: 'BOOLEANO' },
  { codigo: 'caja.movimientos', modulo: 'caja', descripcion: 'Registrar ingresos y egresos (límite en Bs)', tipo: 'MONTO' },
  { codigo: 'caja.ver_esperado', modulo: 'caja', descripcion: 'Ver el efectivo esperado del arqueo', tipo: 'BOOLEANO' },
  { codigo: 'caja.aprobar_diferencia', modulo: 'caja', descripcion: 'Aprobar diferencias de arqueo y fondos distintos', tipo: 'BOOLEANO' },
  { codigo: 'caja.reabrir', modulo: 'caja', descripcion: 'Reabrir un turno cerrado', tipo: 'BOOLEANO' },
  { codigo: 'caja.confirmar_qr', modulo: 'caja', descripcion: 'Confirmar pagos QR', tipo: 'BOOLEANO' },
  { codigo: 'caja.conciliar', modulo: 'caja', descripcion: 'Conciliar QR y tarjeta con el banco', tipo: 'BOOLEANO' },
  // Inventario y compras
  { codigo: 'productos.editar', modulo: 'inventario', descripcion: 'Crear y editar productos y precios', tipo: 'BOOLEANO' },
  { codigo: 'inventario.ajustar', modulo: 'inventario', descripcion: 'Ajustes, mermas y conteos', tipo: 'BOOLEANO' },
  { codigo: 'inventario.merma', modulo: 'inventario', descripcion: 'Registrar mermas, roturas y cortesías', tipo: 'BOOLEANO' },
  { codigo: 'compras.registrar', modulo: 'inventario', descripcion: 'Registrar y anular compras', tipo: 'BOOLEANO' },
  { codigo: 'proveedores.editar', modulo: 'inventario', descripcion: 'Gestionar proveedores y pagos', tipo: 'BOOLEANO' },
  // Clientes
  { codigo: 'clientes.editar', modulo: 'clientes', descripcion: 'Crear y editar clientes', tipo: 'BOOLEANO' },
  // Reportes
  { codigo: 'reportes.ver', modulo: 'reportes', descripcion: 'Ver reportes', tipo: 'ALCANCE' },
  // Configuración
  { codigo: 'mesas.editar', modulo: 'configuracion', descripcion: 'Editar mesas y zonas', tipo: 'BOOLEANO' },
  { codigo: 'tarifas.editar', modulo: 'configuracion', descripcion: 'Editar tarifas', tipo: 'BOOLEANO' },
  { codigo: 'configuracion.editar', modulo: 'configuracion', descripcion: 'Impresora, ticket y parámetros', tipo: 'BOOLEANO' },
  // Seguridad
  { codigo: 'usuarios.gestionar', modulo: 'seguridad', descripcion: 'Usuarios, roles y permisos', tipo: 'BOOLEANO' },
  { codigo: 'sucursales.gestionar', modulo: 'seguridad', descripcion: 'Crear y editar sucursales', tipo: 'BOOLEANO' },
  { codigo: 'dispositivos.gestionar', modulo: 'seguridad', descripcion: 'Registrar y revocar dispositivos', tipo: 'BOOLEANO' },
  { codigo: 'bitacora.ver', modulo: 'seguridad', descripcion: 'Ver la bitácora', tipo: 'ALCANCE' },
] as const satisfies readonly DefinicionPermiso[];

export type CodigoPermiso = (typeof PERMISOS)[number]['codigo'];

/** Un permiso está concedido si tiene un valor distinto de vacío y de "false". */
export function tienePermiso(permisos: Record<string, string>, codigo: CodigoPermiso | (string & {})): boolean {
  const valor = permisos[codigo];
  return valor !== undefined && valor !== '' && valor.toLowerCase() !== 'false';
}

/** Roles con los que nace cada organización (editables después) */
/** Rol de sistema para la tablet de barra (se crea por organización). */
export const ROL_BARRA: Partial<Record<CodigoPermiso, string>> = {
  'barra.ver': 'true',
};

export const ROLES_INICIALES: Record<'Cajero' | 'Encargado' | 'Dueño', Partial<Record<CodigoPermiso, string>>> = {
  Cajero: {
    'mesas.abrir': 'true', 'cuentas.agregar_item': 'true', 'cuentas.descuento': '5', 'cuentas.cobrar': 'true',
    'reservas.gestionar': 'true', 'barra.ver': 'true', 'caja.abrir_cerrar': 'true', 'caja.movimientos': '100', 'inventario.merma': 'true',
  },
  Encargado: {
    'mesas.abrir': 'true', 'cuentas.agregar_item': 'true', 'cuentas.anular_item': 'true', 'cuentas.anular': 'true', 'cuentas.descuento': '20',
    'cuentas.cobrar': 'true', 'cuentas.fiar': 'true', 'comprobantes.reimprimir': 'true', 'reservas.gestionar': 'true', 'barra.ver': 'true',
    'caja.abrir_cerrar': 'true', 'caja.movimientos': '1000', 'caja.ver_esperado': 'true', 'caja.aprobar_diferencia': 'true',
    'caja.confirmar_qr': 'true', 'productos.editar': 'true', 'inventario.ajustar': 'true', 'inventario.merma': 'true', 'compras.registrar': 'true',
    'proveedores.editar': 'true', 'clientes.editar': 'true', 'reportes.ver': 'SUCURSAL', 'mesas.editar': 'true',
    'tarifas.editar': 'true', 'configuracion.editar': 'true', 'bitacora.ver': 'SUCURSAL',
  },
  // El dueño tiene todo, sin límites
  Dueño: Object.fromEntries(
    PERMISOS.map((p) => [p.codigo, p.tipo === 'ALCANCE' ? 'TODAS' : p.tipo === 'BOOLEANO' ? 'true' : 'SIN_LIMITE']),
  ) as Record<CodigoPermiso, string>,
};
