import type { Metadata } from 'next';
import { PantallaCambiarClave } from '@/views/pantalla-cambiar-clave';

export const metadata: Metadata = { title: 'Cambiar contraseña' };

export default function PaginaCambiarClave() {
  return <PantallaCambiarClave />;
}
