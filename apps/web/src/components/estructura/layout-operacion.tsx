import type { ReactNode } from 'react';
import { BarraLateral } from '@/components/estructura/barra-lateral';
import { BarraInferior } from '@/components/estructura/barra-inferior';
import { BarraSuperior } from '@/components/estructura/barra-superior';

type PropsLayoutOperacion = {
  titulo: string;
  children: ReactNode;
};

export function LayoutOperacion({ titulo, children }: PropsLayoutOperacion) {
  return (
    <div className="flex min-h-dvh overflow-x-clip bg-[var(--bg)] text-[var(--txt)]">
      <BarraLateral />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col pb-[56px] lg:pb-0">
        <BarraSuperior titulo={titulo} />
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
      <BarraInferior />
    </div>
  );
}