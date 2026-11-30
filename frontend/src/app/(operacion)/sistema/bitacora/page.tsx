import type { Metadata } from 'next';
import { PantallaBitacora } from '@/views/pantalla-bitacora';

export const metadata: Metadata = { title: 'Bitácora' };

export default function PaginaBitacora() {
  return <PantallaBitacora />;
}
