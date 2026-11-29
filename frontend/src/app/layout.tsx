import type { Metadata, Viewport } from 'next';
import { clasesFuentes } from '@/styles/fuentes';
import { ScriptTemaInicial } from '@/components/theme/script-tema-inicial';
import { ProveedorTema } from '@/components/theme/proveedor-tema';
import { ProveedorConsultas } from '@/components/providers/proveedor-consultas';
import { ProveedorDialogo } from '@/components/ui/dialogo';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: { template: '%s · TACO', default: 'TACO · Billar El Junte' },
  description: 'Operación de mesas, caja y salón',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning className={clasesFuentes}>
      <head>
        <ScriptTemaInicial />
      </head>
      <body>
        <ProveedorConsultas>
          <ProveedorTema>
            <ProveedorDialogo>{children}</ProveedorDialogo>
          </ProveedorTema>
        </ProveedorConsultas>
      </body>
    </html>
  );
}