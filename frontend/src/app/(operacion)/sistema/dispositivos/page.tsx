import type { Metadata } from 'next';
import { PantallaDispositivos } from '@/views/pantalla-dispositivos';

export const metadata: Metadata = { title: 'Dispositivos' };

export default function PaginaDispositivos() {
  return <PantallaDispositivos />;
}
