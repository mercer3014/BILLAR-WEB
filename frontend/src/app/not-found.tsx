import type { Metadata } from 'next';
import { EnlaceBoton } from '@/components/ui/enlace-boton';
import { Icono } from '@/components/ui/icono';

export const metadata: Metadata = { title: 'Página no encontrada' };

export default function PaginaNoEncontrada() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[var(--bg)] px-4 py-8 text-center text-[var(--txt)]">
      <Icono nombre="buscar" tamano={48} />
      <p className="etiqueta texto-secundario">Error 404</p>
      <h1 className="titulo-lg">Página no encontrada</h1>
      <p className="texto-secundario max-w-sm text-balance">La dirección que abriste no existe o cambió de lugar.</p>
      <div className="mt-2 flex w-full max-w-xs flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
        <EnlaceBoton href="/salon" variante="primario">
          <Icono nombre="salon" tamano={18} />
          Ir al salón
        </EnlaceBoton>
        <EnlaceBoton href="/ingreso">
          <Icono nombre="candado" tamano={18} />
          Ir al ingreso
        </EnlaceBoton>
      </div>
    </main>
  );
}
