import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PantallaAjustes } from '@/views/pantalla-ajustes';

export const metadata: Metadata = { title: 'Ajustes' };

const REDIRECCION_SISTEMA: Record<string, string> = {
  usuarios: '/sistema/usuarios',
  bitacora: '/sistema/bitacora',
  dispositivos: '/sistema/dispositivos',
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PaginaAjustes({ searchParams }: Props) {
  const params = await searchParams;
  const raw = params.seccion;
  const seccion = (Array.isArray(raw) ? raw[0] : raw)?.toLowerCase() ?? '';
  const destino = REDIRECCION_SISTEMA[seccion];
  if (destino) redirect(destino);

  return <PantallaAjustes />;
}
