import type { Metadata } from 'next';
import { PantallaIngreso } from '@/views/pantalla-ingreso';

export const metadata: Metadata = { title: 'Ingreso' };

export default function PaginaIngreso() {
  return <PantallaIngreso />;
}