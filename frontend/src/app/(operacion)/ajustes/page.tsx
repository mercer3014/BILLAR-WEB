import type { Metadata } from 'next';
import { PantallaAjustes } from '@/views/pantalla-ajustes';

export const metadata: Metadata = { title: 'Ajustes' };

export default function PaginaAjustes() {
  return <PantallaAjustes />;
}