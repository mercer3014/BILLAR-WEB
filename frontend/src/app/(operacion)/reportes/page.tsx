import type { Metadata } from 'next';
import { PantallaReportes } from '@/views/pantalla-reportes';

export const metadata: Metadata = { title: 'Reportes' };

export default function PaginaReportes() {
  return <PantallaReportes />;
}
