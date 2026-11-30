import type { Metadata } from 'next';
import { PantallaProveedores } from '@/views/pantalla-proveedores';

export const metadata: Metadata = { title: 'Proveedores' };

export default function PaginaProveedores() {
  return <PantallaProveedores />;
}
