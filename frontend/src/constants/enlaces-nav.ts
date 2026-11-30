import { tienePermiso, type CodigoPermiso, type UsuarioActual } from '@taco/shared';
import type { NombreIcono } from '@/components/ui/icono';

export type IdGrupoNav = 'operacion' | 'inventario' | 'gestion' | 'sistema' | 'configuracion';

export type EnlaceNav = {
  href: string;
  etiqueta: string;
  icono: NombreIcono;
  grupo: IdGrupoNav;
  /** Si se indica, el usuario necesita al menos uno de estos permisos (el propietario siempre pasa). */
  permisosAlguno?: readonly CodigoPermiso[];
  /** Si es true, también se muestra si es propietario aunque no tenga otros permisos del grupo. */
  soloPropietarioTambien?: boolean;
};

export type GrupoNav = {
  id: IdGrupoNav;
  etiqueta: string;
  enlaces: EnlaceNav[];
};

const ETIQUETA_GRUPO: Record<IdGrupoNav, string> = {
  operacion: 'Operación',
  inventario: 'Inventario',
  gestion: 'Gestión',
  sistema: 'Sistema',
  configuracion: 'Configuración',
};

const ORDEN_GRUPOS: readonly IdGrupoNav[] = [
  'operacion',
  'inventario',
  'gestion',
  'sistema',
  'configuracion',
];

/** Fuente única de navegación para barra lateral, barra inferior y título superior. */
export const enlacesOperacion: readonly EnlaceNav[] = [
  // Operación
  { href: '/salon', etiqueta: 'Salón', icono: 'salon', grupo: 'operacion' },
  {
    href: '/barra',
    etiqueta: 'Barra',
    icono: 'barra',
    grupo: 'operacion',
    permisosAlguno: ['barra.ver'],
  },
  {
    href: '/ventas',
    etiqueta: 'Ventas',
    icono: 'ventas',
    grupo: 'operacion',
    permisosAlguno: ['cuentas.agregar_item', 'cuentas.cobrar'],
  },
  {
    href: '/caja',
    etiqueta: 'Caja',
    icono: 'caja',
    grupo: 'operacion',
    permisosAlguno: ['caja.abrir_cerrar'],
  },
  {
    href: '/clientes',
    etiqueta: 'Clientes',
    icono: 'clientes',
    grupo: 'operacion',
    permisosAlguno: ['cuentas.fiar', 'reservas.gestionar'],
  },
  // Inventario
  {
    href: '/catalogo',
    etiqueta: 'Catálogo',
    icono: 'productos',
    grupo: 'inventario',
    permisosAlguno: ['productos.editar'],
  },
  {
    href: '/inventario',
    etiqueta: 'Inventario',
    icono: 'inventario',
    grupo: 'inventario',
    permisosAlguno: ['inventario.ajustar'],
  },
  {
    href: '/compras',
    etiqueta: 'Compras',
    icono: 'compras',
    grupo: 'inventario',
    permisosAlguno: ['compras.registrar'],
  },
  {
    href: '/proveedores',
    etiqueta: 'Proveedores',
    icono: 'proveedores',
    grupo: 'inventario',
    permisosAlguno: ['proveedores.editar'],
  },
  // Gestión
  {
    href: '/reportes',
    etiqueta: 'Reportes',
    icono: 'reportes',
    grupo: 'gestion',
    permisosAlguno: ['reportes.ver'],
  },
  {
    href: '/panel',
    etiqueta: 'Panel',
    icono: 'panel',
    grupo: 'gestion',
    permisosAlguno: ['reportes.ver'],
  },
  // Sistema
  {
    href: '/sistema/usuarios',
    etiqueta: 'Usuarios y roles',
    icono: 'usuarios',
    grupo: 'sistema',
    permisosAlguno: ['usuarios.gestionar'],
  },
  {
    href: '/sistema/bitacora',
    etiqueta: 'Bitácora',
    icono: 'bitacora',
    grupo: 'sistema',
    permisosAlguno: ['bitacora.ver'],
  },
  {
    href: '/sistema/dispositivos',
    etiqueta: 'Dispositivos',
    icono: 'dispositivos',
    grupo: 'sistema',
    permisosAlguno: ['dispositivos.gestionar'],
  },
  // Configuración
  {
    href: '/ajustes',
    etiqueta: 'Ajustes',
    icono: 'ajustes',
    grupo: 'configuracion',
    permisosAlguno: ['mesas.editar', 'tarifas.editar', 'configuracion.editar'],
    soloPropietarioTambien: true,
  },
];

/** Evalúa si el usuario actual puede ver una sección según sus permisos. */
export function puedeVerEnlace(enlace: EnlaceNav, usuario: UsuarioActual): boolean {
  if (usuario.usuario.esPropietario) return true;
  if (!enlace.permisosAlguno || enlace.permisosAlguno.length === 0) return true;
  return enlace.permisosAlguno.some((codigo) => tienePermiso(usuario.permisos, codigo));
}

/** Devuelve los enlaces permitidos agrupados por bloque; omite grupos vacíos. */
export function gruposVisiblesPara(usuario: UsuarioActual): GrupoNav[] {
  const permitidos = enlacesOperacion.filter((enlace) => puedeVerEnlace(enlace, usuario));
  const resultado: GrupoNav[] = [];

  for (const id of ORDEN_GRUPOS) {
    const enlaces = permitidos.filter((e) => e.grupo === id);
    if (enlaces.length > 0) {
      resultado.push({ id, etiqueta: ETIQUETA_GRUPO[id], enlaces });
    }
  }

  return resultado;
}

/** Lista plana de enlaces permitidos en el orden de los grupos. */
export function enlacesVisiblesPara(usuario: UsuarioActual): EnlaceNav[] {
  return enlacesOperacion.filter((enlace) => puedeVerEnlace(enlace, usuario));
}

/** Comprueba si una ruta corresponde a un enlace (coincidencia exacta o subruta). */
export function esRutaActiva(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Obtiene el título para la barra superior desde la fuente única de rutas. */
export function tituloDesdeRuta(pathname: string): string {
  const ordenados = [...enlacesOperacion].sort((a, b) => b.href.length - a.href.length);
  const enlace = ordenados.find(({ href }) => esRutaActiva(pathname, href));
  return enlace?.etiqueta ?? 'Operación';
}
