import type { Metadata } from 'next';
import { PantallaInventario } from '@/views/pantalla-inventario';

export const metadata: Metadata = { title: 'Inventario' };

export default function PaginaInventario() {
  return <PantallaInventario />;
}
