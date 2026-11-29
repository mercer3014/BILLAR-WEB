import type { Metadata } from 'next';
import { modulosPendientes } from '@/constants/modulos-pendientes';
import { PantallaModuloPendiente } from '@/views/pantalla-modulo-pendiente';

export const metadata: Metadata = { title: 'Reportes' };

export default function PaginaReportes() {
  return <PantallaModuloPendiente {...modulosPendientes.reportes} />;
}
