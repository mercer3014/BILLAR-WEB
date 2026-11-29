import type { Metadata, Viewport } from 'next';
import { clasesFuentes } from '@/lib/fuentes';
import { ScriptTemaInicial } from '@/components/tema/script-tema-inicial';
import { ProveedorTema } from '@/components/tema/proveedor-tema';
import { ProveedorDialogo } from '@/components/ui/dialogo';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: 'TACO · Billar El Junte',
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
        <ProveedorTema>
          <ProveedorDialogo>{children}</ProveedorDialogo>
        </ProveedorTema>
      </body>
    </html>
  );
}