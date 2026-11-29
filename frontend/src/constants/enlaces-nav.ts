import type { NombreIcono } from '@/components/ui/icono';

export type EnlaceNav = {
  href: string;
  etiqueta: string;
  icono: NombreIcono;
  insignia?: number;
};

export const enlacesOperacion: EnlaceNav[] = [
  { href: '/salon', etiqueta: 'Salón', icono: 'salon', insignia: 8 },
  { href: '/caja', etiqueta: 'Caja', icono: 'caja' },
  { href: '/productos', etiqueta: 'Productos', icono: 'productos' },
  { href: '/clientes', etiqueta: 'Clientes', icono: 'clientes' },
  { href: '/reportes', etiqueta: 'Reportes', icono: 'reportes' },
  { href: '/ajustes', etiqueta: 'Ajustes', icono: 'ajustes' },
];