import type { Metadata } from 'next';
import { PantallaDetalleMesa } from '@/views/pantalla-detalle-mesa';

type Props = { params: Promise<{ mesaId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { mesaId } = await params;
  return { title: `Mesa ${mesaId.slice(0, 8)}…` };
}

export default async function PaginaDetalleMesa({ params }: Props) {
  const { mesaId } = await params;
  return <PantallaDetalleMesa mesaId={mesaId} />;
}