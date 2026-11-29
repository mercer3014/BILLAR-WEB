import type { UsoArchivo } from '@taco/shared';

export interface OpcionDemo {
  ruta: string;
  etiqueta: string;
}

const PRODUCTOS: OpcionDemo[] = [
  { ruta: '/demo/productos/pacena-620.webp', etiqueta: 'Paceña' },
  { ruta: '/demo/productos/huari-620.webp', etiqueta: 'Huari' },
  { ruta: '/demo/productos/corona-355.webp', etiqueta: 'Corona' },
  { ruta: '/demo/productos/coca-cola-2l.webp', etiqueta: 'Coca 2L' },
  { ruta: '/demo/productos/chuflay.webp', etiqueta: 'Chuflay' },
  { ruta: '/demo/productos/cigarrillos.webp', etiqueta: 'Cigarrillos' },
  { ruta: '/demo/productos/papas-fritas.webp', etiqueta: 'Papas' },
  { ruta: '/demo/productos/agua-1500.webp', etiqueta: 'Agua' },
];

const MESAS: OpcionDemo[] = [
  { ruta: '/demo/mesas/vip.webp', etiqueta: 'Mesa VIP' },
  { ruta: '/demo/mesas/pool-1.webp', etiqueta: 'Pool 1' },
  { ruta: '/demo/mesas/pool-3.webp', etiqueta: 'Pool 3' },
  { ruta: '/demo/mesas/snooker.webp', etiqueta: 'Snooker' },
  { ruta: '/demo/mesas/carambola.webp', etiqueta: 'Carambola' },
  { ruta: '/demo/mesas/cartas-1.webp', etiqueta: 'Cartas' },
  { ruta: '/demo/mesas/karaoke.webp', etiqueta: 'Karaoke' },
  { ruta: '/demo/mesas/sala-privada.webp', etiqueta: 'Sala privada' },
];

const SUCURSALES: OpcionDemo[] = [
  { ruta: '/demo/sucursales/centro.webp', etiqueta: 'Centro' },
  { ruta: '/demo/sucursales/equipetrol.webp', etiqueta: 'Equipetrol' },
  { ruta: '/demo/sucursales/plan-3000.webp', etiqueta: 'Plan 3000' },
];

export function galeriaDemo(uso: UsoArchivo): OpcionDemo[] {
  if (uso === 'producto') return PRODUCTOS;
  if (uso === 'mesa') return MESAS;
  return SUCURSALES;
}