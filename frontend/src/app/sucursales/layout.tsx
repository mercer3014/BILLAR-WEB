'use client';

import type { ReactNode } from 'react';
import { ProtegerOperacion } from '@/components/layout/proteger-operacion';

/** Fuera de la sucursal: sesión requerida, sin el menú de operación. */
export default function LayoutSucursales({ children }: { children: ReactNode }) {
  return (
    <ProtegerOperacion pathname="/sucursales" sinLayout>
      {children}
    </ProtegerOperacion>
  );
}
