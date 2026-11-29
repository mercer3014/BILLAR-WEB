import type { Metadata } from 'next';
import { modulosPendientes } from '@/constants/modulos-pendientes';
import { PantallaModuloPendiente } from '@/views/pantalla-modulo-pendiente';

export const metadata: Metadata = { title: 'Productos' };

export default function PaginaProductos() {
  return <PantallaModuloPendiente {...modulosPendientes.productos} />;
}
