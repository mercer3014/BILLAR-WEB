import type { Metadata } from 'next';
import { PantallaClientes } from '@/views/pantalla-clientes';

export const metadata: Metadata = { title: 'Clientes y reservas' };

export default function PaginaClientes() {
  return <PantallaClientes />;
}
