import type { Metadata } from 'next';
import { PantallaDetalleMesa } from '@/views/pantalla-detalle-mesa';

type Props = { params: Promise<{ mesaId: string }> };

// El nombre real de la mesa lo pone la vista en el título cuando carga
export const metadata: Metadata = { title: 'Mesa' };

export default async function PaginaDetalleMesa({ params }: Props) {
  const { mesaId } = await params;
  return <PantallaDetalleMesa mesaId={mesaId} />;
}