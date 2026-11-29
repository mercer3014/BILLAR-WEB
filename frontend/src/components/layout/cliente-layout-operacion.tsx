'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ProtegerOperacion } from '@/components/layout/proteger-operacion';

export function ClienteLayoutOperacion({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  return <ProtegerOperacion pathname={pathname}>{children}</ProtegerOperacion>;
}