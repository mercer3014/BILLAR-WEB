import type { Metadata } from 'next';
import { PantallaCatalogo } from '@/views/pantalla-catalogo';

export const metadata: Metadata = { title: 'Catálogo' };

export default function PaginaCatalogo() {
  return <PantallaCatalogo />;
}
