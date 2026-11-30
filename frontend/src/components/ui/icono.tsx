import type { SVGProps } from 'react';

export type NombreIcono =
  | 'luna'
  | 'sol'
  | 'salon'
  | 'caja'
  | 'productos'
  | 'clientes'
  | 'reportes'
  | 'ajustes'
  | 'tienda'
  | 'chevron-abajo'
  | 'buscar'
  | 'candado'
  | 'salir'
  | 'pool'
  | 'cartas'
  | 'salas'
  | 'consumo'
  | 'mas'
  | 'menos'
  | 'pausa'
  | 'reanudar'
  | 'mover'
  | 'cobrar'
  | 'borrar-pin'
  | 'basurero'
  | 'ojo'
  | 'ojo-tachado'
  | 'correo'
  | 'teclado'
  | 'lapiz'
  | 'grilla'
  | 'lista'
  | 'excel'
  | 'cancelar'
  | 'ventas'
  | 'barra'
  | 'inventario'
  | 'compras'
  | 'proveedores'
  | 'usuarios'
  | 'bitacora'
  | 'dispositivos'
  | 'panel-contraer'
  | 'panel-expandir'
  | 'menu-mas'
  | 'cerrar'
  | 'panel'
  | 'campana'
  | 'merma-rotura'
  | 'merma-cortesia'
  | 'merma-personal'
  | 'merma-vencido'
  | 'merma-otra';

type PropsIcono = {
  nombre: NombreIcono;
  tamano?: number;
  accentuar?: boolean;
  className?: string;
  'aria-hidden'?: boolean;
};

const attrsTrazo: SVGProps<SVGSVGElement> = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
};

function trazoAcento(accentuar?: boolean) {
  return accentuar ? 'stroke-[var(--neon)]' : '';
}

export function Icono({
  nombre,
  tamano = 24,
  accentuar,
  className,
  'aria-hidden': oculto = true,
}: PropsIcono) {
  const a = trazoAcento(accentuar);
  const props = { width: tamano, height: tamano, viewBox: '0 0 24 24', 'aria-hidden': oculto as boolean };

  const contenido = (() => {
    switch (nombre) {
      case 'luna':
        return <path d="M20 14A9 9 0 0 1 10 4a9 9 0 1 0 10 10z" />;
      case 'sol':
        return (
          <>
            <circle cx="12" cy="12" r="4" />
            <path className={a} d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
          </>
        );
      case 'salon':
      case 'pool':
        return (
          <>
            <path d="M12 2L22 21H2z" />
            <circle cx="12" cy="11.5" r="1.6" />
            <circle cx="9.3" cy="16.8" r="1.6" />
            <circle className={a || 'stroke-[var(--neon)]'} cx="14.7" cy="16.8" r="1.6" />
          </>
        );
      case 'barra':
        return (
          <>
            <path d="M6 3h12v4H6z" />
            <path d="M8 7v12M16 7v12" />
            <path className={a || 'stroke-[var(--neon)]'} d="M5 19h14" />
            <path d="M10 11h1M13 11h1" />
          </>
        );
      case 'caja':
        return (
          <>
            <path d="M3 13h18v8H3z" />
            <path d="M7 13V3h10v10" />
            <path className={a || 'stroke-[var(--neon)]'} d="M10 7h4" />
            <path d="M7 17h.01M12 17h.01" />
            <path className={a || 'stroke-[var(--neon)]'} d="M17 17h.01" />
          </>
        );
      case 'productos':
        return (
          <>
            <path d="M3 11l2-3V3h4v5l2 3v10H3z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M3 15h8" />
            <path d="M14 9h8l-1.5 12h-5z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M14.8 13h6.4" />
          </>
        );
      case 'clientes':
        return (
          <>
            <circle cx="9" cy="7" r="3.5" />
            <path d="M2 21v-4l3-3h8l3 3v4z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M16 3.8a3.5 3.5 0 0 1 0 6.4" />
            <path className={a || 'stroke-[var(--neon)]'} d="M19 14l3 3v4h-3" />
          </>
        );
      case 'reportes':
        return (
          <>
            <path d="M3 3v18h18" />
            <path d="M6 12h3v6H6z" />
            <path d="M11 8h3v10h-3z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M16 5h3v13h-3z" />
          </>
        );
      case 'ajustes':
        return (
          <>
            <path d="M3 6h3M10.5 6H21" />
            <circle cx="8" cy="6" r="2" />
            <path d="M3 12h10.5M18 12h3" />
            <circle className={a || 'stroke-[var(--neon)]'} cx="16" cy="12" r="2" />
            <path d="M3 18h2M9.5 18H21" />
            <circle cx="7" cy="18" r="2" />
          </>
        );
      case 'tienda':
        return (
          <>
            <path d="M4 10v11h16V10" />
            <path d="M3 3h18l1 6H2z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M9 21v-6h6v6" />
          </>
        );
      case 'chevron-abajo':
        return <path d="M5 9l7 7 7-7" />;
      case 'buscar':
        return (
          <>
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path className={a || 'stroke-[var(--neon)]'} d="M15.5 15.5L21 21" />
          </>
        );
      case 'candado':
        return (
          <>
            <path d="M4 11h16v10H4z" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            <path className={a || 'stroke-[var(--neon)]'} d="M12 15v3" />
          </>
        );
      case 'salir':
        return (
          <>
            <path d="M10 21H3V3h7" />
            <path className={a || 'stroke-[var(--neon)]'} d="M16 7l5 5-5 5M21 12H9" />
          </>
        );
      case 'cartas':
        return (
          <>
            <path d="M3 6h9v14H3z" />
            <path d="M9 3h9v3" />
            <path className={a || 'stroke-[var(--neon)]'} d="M15 11l2.5 3-2.5 3-2.5-3z" />
            <path d="M18 6h3v14h-9" />
          </>
        );
      case 'salas':
        return (
          <>
            <path d="M4 11V7h16v4" />
            <path d="M2 11h4v6h12v-6h4v9H2z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M12 11v6" />
          </>
        );
      case 'consumo':
        return (
          <>
            <path d="M3 11h18" />
            <path d="M5 11v10M19 11v10" />
            <path className={a || 'stroke-[var(--neon)]'} d="M9 3h6l-1 8h-4z" />
          </>
        );
      case 'mas':
        return <path d="M12 4v16M4 12h16" />;
      case 'menos':
        return <path d="M4 12h16" />;
      case 'pausa':
        return <path d="M8 4v16M16 4v16" />;
      case 'reanudar':
        return <path d="M7 4l12 8-12 8z" />;
      case 'mover':
        return (
          <>
            <path d="M4 8h15M15 4l4 4-4 4" />
            <path className={a} d="M20 16H5M9 12l-4 4 4 4" />
          </>
        );
      case 'cobrar':
        return (
          <>
            <path d="M2 6h20v12H2z" />
            <circle className={a || 'stroke-[var(--neon)]'} cx="12" cy="12" r="3" />
            <path d="M5 9h.01M19 15h.01" />
          </>
        );
      case 'borrar-pin':
        return (
          <>
            <path d="M22 4H8L2 12l6 8h14z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M12 9l6 6M18 9l-6 6" />
          </>
        );
      case 'cancelar':
        return (
          <>
            <circle cx="12" cy="12" r="9" />
            <path className={a} d="M9 9l6 6M15 9l-6 6" />
          </>
        );
      case 'basurero':
        return (
          <>
            <path d="M4 7h16" />
            <path d="M9 7V5h6v2" />
            <path d="M6 7l1 14h10l1-14" />
            <path className={a} d="M10 11v6M14 11v6" />
          </>
        );
      case 'ojo':
        return (
          <>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle className={a} cx="12" cy="12" r="3" />
          </>
        );
      case 'ojo-tachado':
        return (
          <>
            <path d="M6.5 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c2 0 3.8-.7 5.3-1.6M10 5.2c.6-.1 1.3-.2 2-.2 6.4 0 10 7 10 7s-.9 1.7-2.6 3.5" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            <path className={a} d="M3 3l18 18" />
          </>
        );
      case 'correo':
        return (
          <>
            <path d="M3 5h18v14H3z" />
            <path className={a} d="M3 6l9 7 9-7" />
          </>
        );
      case 'teclado':
        return (
          <>
            <path d="M5 4h4v4H5zM10 4h4v4h-4zM15 4h4v4h-4zM5 10h4v4H5zM10 10h4v4h-4zM15 10h4v4h-4z" />
            <path className={a} d="M10 16h4v4h-4z" />
          </>
        );
      case 'lapiz':
        return (
          <>
            <path d="M4 20h4l10-10-4-4L4 16v4z" />
            <path className={a} d="M13 7l4 4" />
          </>
        );
      case 'grilla':
        return (
          <>
            <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
          </>
        );
      case 'lista':
        return (
          <>
            <path d="M8 6h13M8 12h13M8 18h13" />
            <path className={a} d="M4 6h1M4 12h1M4 18h1" />
          </>
        );
      case 'excel':
        return (
          <>
            <path d="M4 3h16v18H4z" className="stroke-[#217346]" />
            <path d="M8 7v10M12 7v10M16 7v10M7 11h10" className="stroke-[#217346]" />
          </>
        );
      case 'ventas':
        return (
          <>
            <path d="M2 4h3l2.5 11h11L21 7H6" />
            <circle cx="9" cy="19" r="1.5" />
            <circle cx="17" cy="19" r="1.5" />
            <path className={a || 'stroke-[var(--neon)]'} d="M10 11h7" />
          </>
        );
      case 'inventario':
        return (
          <>
            <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
            <path d="M3 7l9 4 9-4" />
            <path className={a || 'stroke-[var(--neon)]'} d="M12 11v10" />
          </>
        );
      case 'compras':
        return (
          <>
            <path d="M2 6h13v10H2z" />
            <path d="M15 10h4l3 3v3h-7z" />
            <circle className={a || 'stroke-[var(--neon)]'} cx="6.5" cy="18.5" r="2" />
            <circle className={a || 'stroke-[var(--neon)]'} cx="17.5" cy="18.5" r="2" />
          </>
        );
      case 'proveedores':
        return (
          <>
            <path d="M4 21V4h10v17" />
            <path d="M14 9h6v12" />
            <path d="M2 21h20" />
            <path className={a || 'stroke-[var(--neon)]'} d="M7 8h4M7 12h4M7 16h4M17 13h.01M17 17h.01" />
          </>
        );
      case 'usuarios':
        return (
          <>
            <circle cx="9" cy="7" r="3.5" />
            <path d="M2 21v-3.5l3-2.5h7" />
            <path className={a || 'stroke-[var(--neon)]'} d="M17 11l4 1.5V16c0 2.5-1.7 4.2-4 5-2.3-.8-4-2.5-4-5v-3.5z" />
          </>
        );
      case 'bitacora':
        return (
          <>
            <path d="M5 3h14v18H5z" />
            <path d="M8 8h8M8 12h8" />
            <path className={a || 'stroke-[var(--neon)]'} d="M8 16h5" />
          </>
        );
      case 'dispositivos':
        return (
          <>
            <path d="M4 3h16v18H4z" />
            <path d="M8 7h8" />
            <path className={a || 'stroke-[var(--neon)]'} d="M11 18h2" />
          </>
        );
      case 'panel-contraer':
        return (
          <>
            <path d="M4 6h16" />
            <path className={a} d="M4 12h16" />
            <path d="M4 18h16" />
          </>
        );
      case 'panel-expandir':
        return (
          <>
            <path d="M4 6h16" />
            <path className={a} d="M4 12h16" />
            <path d="M4 18h16" />
          </>
        );
      case 'menu-mas':
        return (
          <>
            <path d="M4 6h16" />
            <path className={a} d="M4 12h16" />
            <path d="M4 18h16" />
          </>
        );
      case 'cerrar':
        return <path d="M6 6l12 12M18 6L6 18" />;
      case 'panel':
        return (
          <>
            <path d="M3 3h8v8H3z" />
            <path d="M13 3h8v5h-8z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M13 10h8v11h-8z" />
            <path d="M3 13h8v8H3z" />
          </>
        );
      case 'campana':
        return (
          <>
            <path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4z" />
            <path className={a || 'stroke-[var(--neon)]'} d="M10 20a2 2 0 0 0 4 0" />
          </>
        );
      case 'merma-rotura':
        return (
          <>
            <path d="M9 3h6v4l3 4v10H6V11l3-4z" />
            <path className={a} d="M10 11l3 3-2 2 3 3" />
          </>
        );
      case 'merma-cortesia':
        return (
          <>
            <path d="M3 9h18v12H3z" />
            <path d="M2 6h20v3H2z" />
            <path className={a} d="M12 6v15" />
            <path d="M12 6c0-2-2-3-3.5-3S6 4 6 5.5 7.5 6 12 6zm0 0c0-2 2-3 3.5-3S18 4 18 5.5 16.5 6 12 6z" />
          </>
        );
      case 'merma-personal':
        return (
          <>
            <circle cx="12" cy="7.5" r="3.5" />
            <path d="M4 21v-3l3-3h10l3 3v3z" />
            <path className={a} d="M9 18h6" />
          </>
        );
      case 'merma-vencido':
        return (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
            <path className={a} d="M4 4l16 16" />
          </>
        );
      case 'merma-otra':
        return (
          <>
            <path d="M4 5h16v14H4z" />
            <path d="M8 9h8M8 13h5" />
            <path className={a} d="M16 15h.01" />
          </>
        );
      default:
        return null;
    }
  })();

  return (
    <svg
      {...props}
      {...attrsTrazo}
      // Sin color fijo: el ícono hereda el color del texto de su contenedor (currentColor).
      // Fijarlo aquí chocaba con el color que se pasa por className.
      className={['block shrink-0', className].filter(Boolean).join(' ')}
    >
      {contenido}
    </svg>
  );
}