import type { Metadata } from 'next';
import { PantallaSucursales } from '@/views/pantalla-sucursales';

export const metadata: Metadata = { title: 'Sucursales' };

export default function PaginaSucursales() {
  return <PantallaSucursales />;
}
