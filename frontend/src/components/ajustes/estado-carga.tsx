import type { ReactNode } from 'react';
import { Boton } from '@/components/ui/boton';

export function EstadoCarga() {
  return (
    <div className="mx-auto flex w-full max-w-[44rem] flex-col gap-3" aria-busy="true" aria-label="Cargando">
      <div className="h-11 animate-pulse rounded-sm bg-[var(--ele)]" />
      <div className="h-48 animate-pulse rounded-md bg-[var(--ele)]" />
    </div>
  );
}

export function EstadoError({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center" role="alert">
      <p className="text-[var(--sec)]">{mensaje}</p>
      <Boton variante="primario" onClick={onReintentar}>
        Reintentar
      </Boton>
    </div>
  );
}

export function MarcoAjustes({ children, titulo, descripcion }: { children: ReactNode; titulo: string; descripcion?: string }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <header>
        <h2 className="titulo-md">{titulo}</h2>
        {descripcion ? <p className="mt-1 text-sm text-[var(--sec)]">{descripcion}</p> : null}
      </header>
      {children}
    </section>
  );
}