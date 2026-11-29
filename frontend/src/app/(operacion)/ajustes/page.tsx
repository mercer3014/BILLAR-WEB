import type { Metadata } from 'next';
import { modulosPendientes } from '@/constants/modulos-pendientes';
import { PantallaModuloPendiente } from '@/views/pantalla-modulo-pendiente';

export const metadata: Metadata = { title: 'Ajustes' };

export default function PaginaAjustes() {
  return <PantallaModuloPendiente {...modulosPendientes.ajustes} />;
}
