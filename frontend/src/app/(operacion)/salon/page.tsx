import type { Metadata } from 'next';
import { PantallaSalon } from '@/views/pantalla-salon';

export const metadata: Metadata = { title: 'Salón' };

export default function PaginaSalon() {
  return <PantallaSalon />;
}