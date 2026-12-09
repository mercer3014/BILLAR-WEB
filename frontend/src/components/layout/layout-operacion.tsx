import type { ReactNode } from 'react';
import { BarraLateral } from '@/components/layout/barra-lateral';
import { BarraInferior } from '@/components/layout/barra-inferior';
import { BarraSuperior } from '@/components/layout/barra-superior';
import { ProveedorAlertas } from '@/components/layout/proveedor-alertas';
import { ProveedorPanelPorCobrar } from '@/components/layout/panel-por-cobrar';

type PropsLayoutOperacion = {
  titulo: string;
  /** Al cambiar (otra sucursal) la pantalla se monta de nuevo: sin filtros ni conexión en vivo anteriores */
  claveContenido: string;
  children: ReactNode;
};

export function LayoutOperacion({ titulo, claveContenido, children }: PropsLayoutOperacion) {
  return (
    <div className="flex min-h-dvh overflow-x-clip bg-[var(--bg)] text-[var(--txt)]">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:min-h-[var(--control-h)] focus:rounded-sm focus:bg-[var(--sup)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[var(--pano)]"
      >
        Saltar al contenido
      </a>
      <BarraLateral />
      <ProveedorPanelPorCobrar>
        <ProveedorAlertas>
          <div className="flex min-h-dvh min-w-0 flex-1 flex-col pb-[56px] md:pb-0">
            <BarraSuperior titulo={titulo} />
            <main key={claveContenido} id="contenido-principal" className="flex min-h-0 flex-1 flex-col">
              {children}
            </main>
          </div>
        </ProveedorAlertas>
      </ProveedorPanelPorCobrar>
      <BarraInferior />
    </div>
  );
}