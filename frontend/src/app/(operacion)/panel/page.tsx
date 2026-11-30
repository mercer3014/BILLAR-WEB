import type { Metadata } from 'next';
import { PantallaPanel } from '@/views/pantalla-panel';

export const metadata: Metadata = { title: 'Panel' };

export default function PaginaPanel() {
  return <PantallaPanel />;
}
