import { EnlaceBoton } from '@/components/ui/enlace-boton';
import { Icono } from '@/components/ui/icono';
import type { ModuloPendiente } from '@/constants/modulos-pendientes';

/** Pantalla honesta para un módulo en construcción: sin datos ni cifras, solo lo que incluirá. */
export function PantallaModuloPendiente({ titulo, icono, funciones }: ModuloPendiente) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-6 px-4 py-8 text-center lg:px-6">
      <div className="flex max-w-md flex-col items-center gap-3">
        <Icono nombre={icono} tamano={48} />
        <h2 className="titulo-lg text-balance">El módulo de {titulo.toLowerCase()} está en construcción</h2>
        <p className="texto-secundario text-balance">Todavía no se puede usar y no muestra datos.</p>
      </div>

      <section className="w-full max-w-md border border-[var(--linf)] bg-[var(--sup)]">
        <h3 className="etiqueta texto-secundario border-b border-[var(--lin)] px-4 py-3">Qué incluirá</h3>
        <ul className="divide-y divide-[var(--lin)]">
          {funciones.map((funcion) => (
            <li key={funcion} className="px-4 py-3 text-balance">
              {funcion}
            </li>
          ))}
        </ul>
      </section>

      <EnlaceBoton href="/salon" variante="primario">
        <Icono nombre="salon" tamano={18} />
        Volver al salón
      </EnlaceBoton>
    </div>
  );
}
