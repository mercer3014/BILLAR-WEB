import type { Metadata } from 'next';
import { modulosPendientes } from '@/constants/modulos-pendientes';
import { PantallaModuloPendiente } from '@/views/pantalla-modulo-pendiente';

export const metadata: Metadata = { title: 'Clientes' };

export default function PaginaClientes() {
  return <PantallaModuloPendiente {...modulosPendientes.clientes} />;
}
