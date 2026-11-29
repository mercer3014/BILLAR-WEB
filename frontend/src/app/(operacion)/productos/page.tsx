import type { Metadata } from 'next';
import { PantallaProductos } from '@/views/pantalla-productos';

export const metadata: Metadata = { title: 'Productos' };

export default function PaginaProductos() {
  return <PantallaProductos />;
}
