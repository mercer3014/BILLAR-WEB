import type { Metadata } from 'next';
import { PantallaCompras } from '@/views/pantalla-compras';

export const metadata: Metadata = { title: 'Compras' };

export default function PaginaCompras() {
  return <PantallaCompras />;
}
