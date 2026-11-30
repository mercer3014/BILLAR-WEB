import type { Metadata } from 'next';
import { PantallaUsuarios } from '@/views/pantalla-usuarios';

export const metadata: Metadata = { title: 'Usuarios y roles' };

export default function PaginaUsuarios() {
  return <PantallaUsuarios />;
}
