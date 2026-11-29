import type { ReactNode } from 'react';
import { ClienteLayoutOperacion } from '@/components/layout/cliente-layout-operacion';

export default function LayoutOperacionGrupo({ children }: { children: ReactNode }) {
  return <ClienteLayoutOperacion>{children}</ClienteLayoutOperacion>;
}